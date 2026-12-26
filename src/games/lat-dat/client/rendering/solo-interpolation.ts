import { createSnapshotBuffer } from "@/core/netcode/snapshot-buffer";
import type { SoloView } from "../../logic/solo/snapshot";
import { blendBodies } from "./interpolation";

export function soloBuffer() {
  return createSnapshotBuffer<SoloView>({
    continuous: (a, b) => a.round === b.round && a.phase === b.phase,
    margin: 10,
    minDelay: 40,
    maxDelay: 140,
    blend: (a, b, t) => ({
      ...b,
      seconds: a.seconds + (b.seconds - a.seconds) * t,
      bridges: blendBodies(a.bridges, b.bridges, t),
      fighters: b.fighters.map((f) => {
        const prev = a.fighters.find((o) => o.id === f.id);
        return prev && !prev.out && !f.out ? { ...f, b: blendBodies(prev.b, f.b, t) } : f;
      }),
      weapons: b.weapons.map((w) => {
        const prev = a.weapons.find((o) => o.id === w.id && o.owner === w.owner);
        return prev ? { ...w, b: blendBodies(prev.b, w.b, t) } : w;
      }),
    }),
  });
}
