import type { View } from "../../logic/rules";
import { BODY_STRIDE } from "../../logic/snapshot";

/** Guests render this far behind the newest snapshot so there is usually a pair to blend between. */
const DELAY_MS = 110;

function blendBodies(a: number[], b: number[], t: number): number[] {
  if (a.length !== b.length) return b;
  const out = new Array<number>(b.length);
  for (let o = 0; o < b.length; o += BODY_STRIDE) {
    for (let k = 0; k < 3; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * t;
    // Normalised lerp, flipping to the shorter arc.
    const dot = a[o + 3] * b[o + 3] + a[o + 4] * b[o + 4] + a[o + 5] * b[o + 5] + a[o + 6] * b[o + 6];
    const s = dot < 0 ? -1 : 1;
    for (let k = 3; k < 7; k++) out[o + k] = a[o + k] * s + (b[o + k] - a[o + k] * s) * t;
  }
  return out;
}

/** Buffers guest snapshots and returns a smoothly interpolated view for the render clock. */
export function snapshotBuffer() {
  const frames: { at: number; view: View }[] = [];
  return {
    push(view: View, at: number) {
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
          return prev ? { ...r, b: blendBodies(prev.b, r.b, f) } : r;
        }),
        props: blendBodies(a.view.props, b.view.props, f),
      };
    },
  };
}
