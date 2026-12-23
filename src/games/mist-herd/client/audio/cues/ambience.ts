import { distance, inside, lodge, type Point } from "../../../logic/forest";
import { lakes } from "../../../logic/landforms";
import { stream, mangroveStream } from "../../../logic/water";
import type { MapId } from "../../../logic/maps";
import type { Cue } from "./cue";
export const fireplace = { x: lodge.x, z: lodge.z + 2.56 };
export function nearestWater(p: Point, map: MapId) {
  const pools = lakes[map];
  const hasStream = map === "oak" || map === "mangrove";
  if (!hasStream && !pools.length) return null;
  const creek = map === "mangrove" ? mangroveStream : stream;
  let best: Point = hasStream ? { x: p.x, z: creek(p.x) } : pools[0];
  if (hasStream)
    for (const dx of [-5, -2, 2, 5]) {
      const q = { x: p.x + dx, z: creek(p.x + dx) };
      if (distance(p, q) < distance(p, best)) best = q;
    }
  for (const l of pools) {
    const t = Math.max(1, Math.hypot((p.x - l.x) / l.rx, (p.z - l.z) / l.rz));
    const q = { x: l.x + (p.x - l.x) / t, z: l.z + (p.z - l.z) / t };
    if (distance(p, q) < distance(p, best)) best = q;
  }
  return best;
}
export function ambience() {
  const next = new Map<string, number>();
  return (
    now: number,
    p: Point,
    map: MapId,
    night: boolean,
    play: (c: Cue) => void,
  ) => {
    const local = inside(p);
    function scatter(
      kind: Cue["kind"],
      delay: number,
      volume: number,
      at?: Point,
    ) {
      if (!next.has(kind)) next.set(kind, now + Math.random() * delay * 0.6);
      if (now < next.get(kind)!) return;
      next.set(kind, now + delay * (0.63 + Math.random()));
      const angle = Math.random() * 6.28,
        r = 5 + Math.random() * 6;
      play({
        kind,
        group: "ambient",
        at: at ?? {
          x: p.x + r * Math.cos(angle),
          z: p.z + r * Math.sin(angle),
        },
        range: at ? 11 : 22,
        volume,
      });
    }
    if (night) {
      scatter("owl", 10, 0.28);
      scatter("cricket", 2.7, 0.145);
    } else scatter("bird", map === "snow" ? 13 : 5.3, 0.26);
    scatter("leaves", 4, 0.16);
    if (map === "glow") {
      scatter("chime", 7, 0.15);
      scatter("drop", 3, 0.21);
    }
    if (map === "mangrove") scatter("drop", 4.6, 0.17);
    if (map === "bloom" && !night) scatter("bee", 9, 0.1);
    if (distance(p, fireplace) < 11) {
      scatter("fire", 0.94, 0.45, fireplace);
      scatter("twigs", 2.75, 0.21, fireplace);
      if (local) scatter("creak", 12, 0.095, lodge);
    }
  };
}
