import { idleInput, type Pilot } from "../../ragdoll/pilot";
import { insideJail, type Point3 } from "../maps/museum";
import { qYaw, v3 } from "../../math";
import type { RigidBody, World } from "../../physics";
import type { MuseumState } from "./state";

// Limit speed at the outside edge of each leaf. Stop *before* the next
// kinematic pose contacts a ragdoll, even if only the captive is in the way.
function swing(world: World, body: RigidBody, angle: number, open: boolean, dt: number,
  radius: number, x: number, y: number, z: number, axis: "jail" | "wc" | "left" | "right") {
  const target = open ? Math.PI / 2 : 0;
  if (angle === target) return angle;
  const step = Math.min(Math.abs(target - angle), 2.6 * dt / (2 * radius));
  const next = angle + Math.sign(target - angle) * step;
  const side = axis === "wc" || axis === "left" ? 1 : -1;
  const rotation = qYaw(next * side);
  const s = Math.sin(next) * radius;
  const c = Math.cos(next) * radius;
  const pos = axis === "wc" || axis === "jail" ? v3(x + side * s, y, z + c) : v3(x + side * c, y, z - s);
  const old = body.translation();
  const blocked = world.intersectionWithShape(pos, rotation, body.collider(0).shape, undefined, undefined,
    undefined, body, col => {
      if (!col.parent()?.isDynamic()) return false;
      const p = col.translation();
      // Allow the leaf to move away from someone leaning against its back.
      return (p.x - old.x) * (pos.x - old.x) + (p.z - old.z) * (pos.z - old.z) > 0;
    });
  if (blocked) return angle;
  body.setNextKinematicTranslation(pos);
  body.setNextKinematicRotation(rotation);
  return next;
}

/** Officers wait clear of the inward swing before approaching the opening. */
export function leaveCell(m: MuseumState, actor: {aiLockingCell: boolean; uvOn: boolean}, p: Point3, pilot: Pilot) {
  const {barsX, corridorZ} = m.spec.jail;
  if (insideJail(p, m.spec)) actor.aiLockingCell = true;
  if (!actor.aiLockingCell) return false;
  actor.uvOn = false;
  if (p.x > barsX + 1.1) {
    actor.aiLockingCell = false;
    m.jailDoorOpen = [...m.roles.values(), ...m.npcs].some(a => a.aiLockingCell);
    pilot.input = idleInput(Math.PI / 2);
    return true;
  }
  m.jailDoorOpen = true;
  if (m.jailDoorAngle < 1.48) {
    pilot.input = idleInput(Math.PI / 2);
    return true;
  }
  const align = Math.abs(p.z - corridorZ) > 0.55;
  const x = align ? barsX - (p.z < corridorZ ? 3.05 : 1.25) : barsX + 1.65;
  const yaw = Math.atan2(x - p.x, corridorZ - p.z);
  pilot.input = { ...idleInput(yaw), mz: 1 };
  return true;
}

export function stepDoors(world: World, m: MuseumState, dt: number) {
  const { jail, wc, halfD, exitGate } = m.spec;
  m.jailDoorAngle = swing(world, m.jailDoorBody, m.jailDoorAngle, m.jailDoorOpen, dt,
    1.15, jail.barsX, 2, jail.corridorZ - 1.15, "jail");
  wc.stalls.forEach((st, i) => {
    m.wcStallAngles[i] = swing(world, m.wcStallBodies[i], m.wcStallAngles[i], m.wcStallOpen[i], dt,
      st.doorHalfW, st.hingeAt.x, 1.32, st.hingeAt.z, "wc");
  });
  m.exitDoors.forEach((door, i) => {
    m.exitAngles[i] = swing(world, door, m.exitAngles[i], m.exitOpen, dt, exitGate.halfW / 2,
      i ? exitGate.halfW : -exitGate.halfW, 1.78, halfD - 0.04, i ? "right" : "left");
  });
  m.truckBody.setNextKinematicTranslation(v3(m.truckX, 1.6, m.spec.truck.z));
}
