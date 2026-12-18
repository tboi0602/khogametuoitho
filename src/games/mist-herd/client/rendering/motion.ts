import type { State, View } from "../../logic/rules";

export const tickSeconds = 1 / 60;
export const publishEvery = 3;
type Pose = Pick<View["actors"][number], "x" | "z" | "jump">;

// Local simulation retains the two most recent exact positions. Render between
// ticks without changing the state used for collisions, HUD or networking.
export function motionBuffer() {
  const previous: Pose[] = [];
  const frames: View[] = [];
  let cursor = 0;
  let lastArrival: number | undefined;
  let delay = publishEvery + 1.5;
  function beforeStep(state: State) {
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i],
        p = (previous[i] ??= { x: 0, z: 0, jump: 0 });
      p.x = a.x;
      p.z = a.z;
      p.jump = Math.max(0, (a.leap - 0.25) / 0.7);
    }
  }
  function receive(v: View, now = performance.now()) {
    const last = frames.at(-1);
    if (last && v.tick <= last.tick) return;
    if (lastArrival !== undefined) {
      // Grow quickly for jitter; shrink slowly after delivery stabilizes.
      // Bound latency rather than predicting actors through collisions.
      const gap = Math.max(0, (now - lastArrival) / 1000 / tickSeconds);
      delay = Math.max(publishEvery + 1.5, Math.min(12, gap + 1.5), delay - 0.03);
    }
    lastArrival = now;
    if (!last || v.tick - last.tick > 15) {
      frames.length = 0;
      cursor = v.tick - delay;
    }
    frames.push(v);
    if (frames.length > 16) frames.shift();
  }
  function between(a: Pose, b: Pose, alpha: number) {
    if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 9) return b;
    return {
      x: a.x + (b.x - a.x) * alpha,
      z: a.z + (b.z - a.z) * alpha,
      jump: b.jump > a.jump + 0.5 ? b.jump : a.jump + (b.jump - a.jump) * alpha,
    };
  }
  function sample(
    view: View,
    state: State | null,
    remainder: number,
    dt: number,
  ): View {
    if (state) {
      const alpha = Math.max(0, Math.min(1, remainder / tickSeconds));
      return {
        ...view,
        seated: state.seated,
        actors: view.actors.map((p, i) => {
          const a = state.actors[i],
            last = previous[i];
          if (!last) return p;
          const pose = between(
            last,
            { x: a.x, z: a.z, jump: Math.max(0, (a.leap - 0.25) / 0.7) },
            alpha,
          );
          return {
            ...p,
            ...pose,
            moving: a.moving,
            running: a.moving && a.input.run,
          };
        }),
      };
    }
    // Guests play back host ticks, not packet arrival times. A small buffer
    // absorbs uneven delivery and never predicts motion through walls.
    if (!frames.length) return view;
    const lag = view.tick - cursor;
    const rate = lag > delay + 1.5 ? 1.1 : lag < delay - 1.5 ? 0.85 : 1;
    cursor = Math.min(
      view.tick,
      Math.max(view.tick - Math.max(18, delay + 6), cursor + (dt / tickSeconds) * rate),
    );
    while (frames.length > 1 && frames[1].tick <= cursor) frames.shift();
    const [a, b] = frames;
    const alpha = b ? Math.max(0, (cursor - a.tick) / (b.tick - a.tick)) : 0;
    return {
      ...view,
      actors: view.actors.map((p, i) => {
        const from = a.actors[i],
          to = b?.actors[i];
        if (!from || !p.alive) return p;
        if (!to) return { ...p, x: from.x, z: from.z, jump: from.jump };
        const pose = between(from, to, alpha);
        return { ...p, x: pose.x, z: pose.z, jump: pose.jump };
      }),
    };
  }
  return { beforeStep, receive, sample };
}
