import { length, lookDirection, sub } from "../../math";
import { RAPIER, solidQueryGroups, type World } from "../../physics";
import { handPoint } from "../../ragdoll/arms";
import type { Ragdoll } from "../../ragdoll/body";
import type { Pilot } from "../../ragdoll/pilot";
import type { Point3 } from "../maps/museum";
import type { Round } from "../round";
import { clearPath } from "./sight";
import type { MuseumState } from "./state";

const CAPACITY = 12;
const RANGE = 8;
type Lamp = { uvOn: boolean; charge: number };
export type Beam = {
  id: string; yaw: number; pitch: number; range: number;
  art: Set<number>; stains: Set<string>; prints: Set<Point3>;
};

export function updateBattery(lamp: Lamp, dt: number) {
  lamp.charge = Math.max(0, Math.min(1, lamp.charge + (lamp.uvOn ? -dt : dt) / CAPACITY));
  if (lamp.charge < 1e-8) {
    lamp.charge = 0;
    lamp.uvOn = false;
  }
}

export function aimBeam(world: World, origin: Point3, yaw: number, pitch: number) {
  const direction = lookDirection(yaw, pitch);
  const wall = world.castRay(new RAPIER.Ray(origin, direction), RANGE, true, undefined, solidQueryGroups);
  const range = wall?.timeOfImpact ?? RANGE;
  return {
    range,
    sees(point: Point3, limit = RANGE) {
      const delta = sub(point, origin);
      const d = length(delta);
      return d <= limit && (delta.x * direction.x + delta.y * direction.y + delta.z * direction.z) >= d * 0.935 && clearPath(world, origin, point);
    },
  };
}

export function stepLamps(r: Round, m: MuseumState, dt: number) {
  m.beams.clear();
  const scan = (id: string, lamp: Lamp, doll: Ragdoll, pilot: Pilot, stunned: number) => {
    if (stunned > r.seconds || m.carries.some(c => c.officerId === id)) lamp.uvOn = false;
    updateBattery(lamp, dt);
    if (!lamp.uvOn) return;
    const { yaw, pitch } = pilot.input;
    const aim = aimBeam(r.world, handPoint(doll, "R"), yaw, pitch);
    const beam: Beam = { id, yaw, pitch, range: aim.range, art: new Set(), stains: new Set(), prints: new Set() };
    m.beams.set(id, beam);
    for (const art of m.spec.artworks) {
      if (art.kind !== "painting") continue;
      const state = m.artworks[art.id];
      const limit = state.loot ? 4.2 + (100 - state.similarity) * 0.038 : RANGE;
      if (!aim.sees({x: art.at[0], y: art.at[1], z: art.at[2]}, limit)) continue;
      beam.art.add(art.id);
      if (state.loot && !state.detected) {
        state.detected = true;
        m.event = { text: art.room, time: r.seconds, alert: true };
      }
    }
    for (const f of r.fighters) {
      if (!f.out && (m.roles.get(f.person.id)?.paintStainUntil ?? 0) > r.seconds &&
        (aim.sees(handPoint(f.doll, "R")) || aim.sees(handPoint(f.doll, "L")))) beam.stains.add(f.person.id);
    }
    for (const pt of m.prints) {
      if (aim.sees({...pt, y: pt.y + 0.04})) beam.prints.add(pt);
    }
  };
  for (const f of r.fighters) {
    const st = m.roles.get(f.person.id);
    if (!f.out && st?.role === "police") scan(f.person.id, st, f.doll, f.pilot, f.health.stunnedUntil);
  }
  for (const n of m.npcs) {
    if (n.kind === "officer" && n.pilot && n.doll) scan(n.id, n, n.doll, n.pilot, n.stunnedUntil);
  }
}
