import { STAND_HEIGHT } from "../ragdoll/anatomy";
import { RAPIER } from "../physics";
import type { State } from "../rules";
import { qPitch, v3 } from "../math";
import type { Station, Vec } from "./cloud-isle";

export const newLatch = () => ({ near: false, far: false, held: 0, locked: false });
const onPad = (p: Vec, v: { x: number; y: number; z: number }) =>
  Math.hypot(v.x - p[0], v.z - p[2]) < 1 && v.y > p[1] && v.y < p[1] + 1.3;

export function driveBridge(state: State, station: Station, dt: number) {
  const latch = state.latches[station.id];
  const beam = state.bodies.decks.get(station.board)!;
  const standing = (p: Vec) => state.racers.find((r) => r.pilot.grounded && onPad(p, r.doll.part("pelvis").translation()));
  const lever = state.bodies.decks.get(station.lever)!;
  const holder = Math.abs(lever.rotation().x) > Math.sin(0.18)
    ? state.racers.find(({ pilot }) => pilot.grips.L?.body === lever || pilot.grips.R?.body === lever)
    : undefined;
  const a = standing(station.near) ?? holder;
  const b = standing(station.far);
  const crate = state.bodies.props.find((p) => p.id === station.supply)!.body;
  latch.near = !!a || (!state.level.coop && onPad(station.near, crate.translation()) && Math.abs(crate.linvel().y) < 0.3);
  latch.far = !!b;
  if (latch.near || latch.locked) {
    const launcher = state.bodies.decks.get(station.launcher)!;
    const at = launcher.translation();
    for (const r of state.racers) {
      const p = r.doll.part("pelvis").translation();
      if (
        !r.pilot.grounded ||
        Math.abs(p.x - at.x) > 0.96 ||
        Math.abs(p.z - at.z) > 0.74 ||
        Math.abs(p.y - at.y - (STAND_HEIGHT + 0.15)) > 0.35 ||
        state.time - r.pilot.lastJump < 1.3 ||
        r.pilot.grips.L ||
        r.pilot.grips.R
      )
        continue;
      for (const part of r.doll.bodies) part.setLinvel(v3(1.25, 7.4, 7), true);
      r.pilot.lastJump = state.time;
      r.pilot.grounded = false;
      r.pilot.recovery.lastX = 1.25;
      r.pilot.recovery.lastZ = 7;
    }
  }
  latch.held = latch.near && b && a !== b ? Math.min(0.35, latch.held + dt) : 0;
  latch.locked ||= latch.held >= 0.35;
  if (!beam.isDynamic()) return;
  const q = beam.rotation();
  const angle = 2 * Math.atan2(q.x, q.w);
  const strength = latch.locked ? 24000 : latch.near ? 9000 : 900;
  // Damped hinge, driven by the load at the actual contact point.
  const torque = -strength * angle - (latch.near || latch.locked ? 3500 : 550) * beam.angvel().x;
  beam.applyTorqueImpulse(v3(torque * dt, 0, 0), true);
  if (latch.locked && Math.abs(angle) < 0.025 && beam.isDynamic()) {
    beam.setAngvel(v3(), true);
    beam.setRotation(qPitch(0), true);
    beam.setBodyType(RAPIER.RigidBodyType.Fixed, true);
  }
}

export function accessible(state: State, index: number) {
  return state.level.stations.every(
    (s) => index < s.unlock || (state.latches[s.id].locked && Math.abs(state.bodies.decks.get(s.board)!.rotation().x) < 0.02),
  );
}
