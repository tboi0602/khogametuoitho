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
        jailDoorAngle: a.museum.jailDoorAngle + (b.museum.jailDoorAngle - a.museum.jailDoorAngle) * t,
        wcStallAngles: b.museum.wcStallAngles.map((angle, i) => angle + (a.museum!.wcStallAngles[i] - angle) * (1 - t)),
        exitAngles: b.museum.exitAngles.map((angle, i) => angle + (a.museum!.exitAngles[i] - angle) * (1 - t)),
        beams: b.museum.beams.map(beam => {
          const prev = a.museum?.beams.find(light => light.id === beam.id);
          if (!prev) return beam;
          const delta = beam.yaw - prev.yaw;
          return {
            ...beam,
            yaw: prev.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * t,
            pitch: prev.pitch + (beam.pitch - prev.pitch) * t,
            range: prev.range + (beam.range - prev.range) * t,
          };
        }),
        bags: b.museum.bags.map(bag => {
          if (!bag.at) return bag;
          const prev = a.museum?.bags.find(item => item.art === bag.art)?.at;
          if (!prev) return bag;
          return { ...bag, at: {
            x: prev.x + (bag.at.x - prev.x) * t,
            y: prev.y + (bag.at.y - prev.y) * t,
            z: prev.z + (bag.at.z - prev.z) * t,
          } };
        }),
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
