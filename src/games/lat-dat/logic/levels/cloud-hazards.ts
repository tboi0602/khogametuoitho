import type { State } from "../rules";
import type { Machine } from "./cloud-isle";
import type { RigidBody } from "../physics";
import { qMul, qPitch, qYaw, v3 } from "../math";
import { gateId } from "./cloud-relays";
import { detach, releaseAll } from "../ragdoll/grab";

// Keep a continuous motor angle when a teammate brakes, including mid-swing.
// The advancing edge is a real collider. Only actual player contacts receive a kick.
export function advanceTrap(s: State, m: Machine, body: RigidBody, dt: number) {
  const section = m.section!,
    gate = s.latches[gateId(section)];
  const assist = gate.near;
  const phase = (s.motors.get(m.id) ?? 0) + dt * (assist ? 0.36 : 1);
  s.motors.set(m.id, phase);
  const yaw = m.yaw ?? 0;
  const frame = qMul(qYaw(yaw), qPitch(m.pitch ?? 0));
  if (m.kind === "ram") {
    const [x, y, z] = m.at;
    const sweep = m.travel * Math.sin(phase * (1.62 + section * 0.13));
    body.setNextKinematicTranslation(v3(x + sweep * Math.cos(yaw), y, z - sweep * Math.sin(yaw)));
    body.setNextKinematicRotation(frame);
  } else body.setNextKinematicRotation(qMul(frame, qYaw(phase * m.travel)));

  const collider = body.collider(0);
  if (!s.racers.some((r) => Math.abs(r.doll.part("pelvis").translation().z - m.at[2]) < 9)) return;
  const hits = new Set<State["racers"][number]>();
  s.world.contactPairsWith(collider, (other) => {
    const owner = (other.parent()?.userData as { player?: string } | undefined)?.player;
    if (!owner) return;
    const hit = s.racers.find((r) => r.id === owner);
    if (!hit || s.time - (hit.pilot.lastStrike ?? -2) < 1.1) return;
    let touching = false;
    s.world.contactPair(collider, other, (manifold) => {
      for (let i = 0; i < manifold.numContacts(); i++) if (manifold.contactDist(i) < 0.008) touching = true;
    });
    if (touching) hits.add(hit);
  });
  for (const hit of hits) {
    hit.pilot.lastStrike = s.time;
    // Do not pull a connected chain of players through the obstacle.
    detach(
      s.world,
      s.racers.map((r) => r.pilot),
      hit.doll.bodies,
    );
    for (const side of ["L", "R"] as const) if (hit.pilot.grips[side]) hit.pilot.blocked[side] = true;
    releaseAll(s.world, hit.pilot);
    const p = hit.doll.part("pelvis").translation(),
      v = hit.doll.part("pelvis").linvel();
    const dir = m.kind === "ram" ? Math.sign(body.linvel().x) || 1 : Math.sign(p.x - m.at[0]) || -1;
    const dx = dir * Math.max(0, (assist ? 3.2 : 7.8) - v.x * dir);
    const dy = Math.min(4.6, Math.max(0, (assist ? 1.6 : 3.65) - v.y));
    for (const b of hit.doll.bodies) {
      const mass = b.mass();
      b.applyImpulse(v3(dx * mass, dy * mass, -0.8 * mass), true);
    }
  }
}
