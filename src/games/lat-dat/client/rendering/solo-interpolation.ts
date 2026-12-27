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
      ...(a.orchard && b.orchard ? { orchard: {
        ...b.orchard,
        door: a.orchard.door + (b.orchard.door - a.orchard.door) * t,
        dogs:b.orchard.dogs.map((dog,i)=>{
          const prev=a.orchard?.dogs[i] ?? dog;
          return {...dog,x:prev.x+(dog.x-prev.x)*t,z:prev.z+(dog.z-prev.z)*t};
        }),
      }} : {}),
      ...(a.museum && b.museum ? { museum: {
        ...b.museum,
        npcs: b.museum.npcs.map((n) => {
          const prev = a.museum?.npcs.find((o) => o.id === n.id);
          if (!prev) return n;
          let dy = n.yaw - prev.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          return {
            ...n,
            x: prev.x + (n.x - prev.x) * t,
            y: prev.y + (n.y - prev.y) * t,
            z: prev.z + (n.z - prev.z) * t,
            yaw: prev.yaw + dy * t,
            b: prev.b.length && n.b.length ? blendBodies(prev.b, n.b, t) : n.b,
          };
        }),
      }} : {}),
      bridges: blendBodies(a.bridges, b.bridges, t),
      fighters: b.fighters.map((f) => {
        const prev = a.fighters.find((o) => o.id === f.id);
        return prev?.b.length && f.b.length ? { ...f, b: blendBodies(prev.b, f.b, t) } : f;
      }),
      weapons: b.weapons.map((w) => {
        const prev = a.weapons.find((o) => o.id === w.id && o.owner === w.owner);
        return prev ? { ...w, b: blendBodies(prev.b, w.b, t) } : w;
      }),
    }),
  });
}
