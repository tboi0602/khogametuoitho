import type { View } from "../../logic/rules";
import { BODY_STRIDE, packRotation, unpackRotation } from "../../logic/snapshot";

/** Guests render this far behind the newest snapshot so there is usually a pair to blend between. */
const DELAY_MS = 110;

function blendBodies(a: number[], b: number[], t: number): number[] {
  if (a.length !== b.length) return b;
  const out = new Array<number>(b.length);
  for (let o = 0; o < b.length; o += BODY_STRIDE) {
    for (let k = 0; k < 3; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * t;
    if (a[o + 3] === b[o + 3]) {
      out[o + 3] = b[o + 3];
      continue;
    }
    // Blend orientations, never the packed codes. Flip for the shorter arc.
    const p = unpackRotation(a[o + 3]), q = unpackRotation(b[o + 3]);
    const dot = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
    const weight = dot < 0 ? t - 1 : 1 - t;
    for (let k = 0; k < 4; k++) p[k] = p[k] * weight + q[k] * t;
    const n = Math.hypot(p[0], p[1], p[2], p[3]);
    out[o + 3] = packRotation(p[0] / n, p[1] / n, p[2] / n, p[3] / n);
  }
  return out;
}

/** Buffers guest snapshots and returns a smoothly interpolated view for the render clock. */
export function snapshotBuffer() {
  const frames: { at: number; view: View }[] = [];
  return {
    push(view: View, at: number) {
      const previous = frames.at(-1);
      if (previous && view.tick < previous.view.tick) return;
      if (previous && view.tick === previous.view.tick) {
        previous.view = view;
        return;
      }
      frames.push({ at, view });
      if (frames.length > 8) frames.shift();
    },
    latest: () => frames.at(-1)?.view ?? null,
    sample(now: number): View | null {
      if (!frames.length) return null;
      const t = now - DELAY_MS;
      let i = frames.length - 1;
      while (i > 0 && frames[i - 1].at > t) i--;
      if (i === 0 || frames[i].at <= t) return frames[Math.max(0, i)].view;
      const a = frames[i - 1], b = frames[i];
      const f = Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at)));
      return {
        ...b.view,
        racers: b.view.racers.map((r) => {
          const prev = a.view.racers.find((p) => p.id === r.id);
          if (!prev || prev.generation !== r.generation) return r;
          const inputs = f < 0.5 ? prev : r;
          return { ...r, ack: inputs.ack, anchors: inputs.anchors, grip: inputs.grip, b: blendBodies(prev.b,r.b,f) };
        }),
        props: a.view.reset !== b.view.reset ? b.view.props : blendBodies(a.view.props, b.view.props, f),
      };
    },
  };
}
