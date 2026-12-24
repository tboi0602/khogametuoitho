import { advanceTrap } from "./cloud-hazards";
import { RAPIER, worldGroups, type World } from "../physics";
import { qMul, qPitch, qRoll, qYaw, v3 } from "../math";
import type { Machine } from "./cloud-isle";
import type { State } from "../rules";

export function installMachines(world: World, machines: Machine[]) {
  return machines.map((m) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...m.at));
    if (m.pitch || m.yaw) body.setRotation(qMul(qYaw(m.yaw ?? 0), qPitch(m.pitch ?? 0)), true);
    const [w, h, d] = m.size;
    const box = (a: number, b: number, c: number, x = 0, y = 0, z = 0) =>
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(a / 2, b / 2, c / 2)
          .setTranslation(x, y, z)
          .setFriction(0.86)
          .setCollisionGroups(worldGroups),
        body,
      );
    if (m.kind === "ring")
      world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, w / 2).setCollisionGroups(worldGroups), body);
    else box(w, h, d);
    if (m.kind === "wheel") box(h, w, d);
    if (m.kind === "basket") {
      for (const side of [-1, 1]) for (const end of [-1, 1]) box(0.16, 4, 0.16, side * 3.2, 2, end * 3.2);
      world.createCollider(
        RAPIER.ColliderDesc.ball(4.4).setTranslation(0, 8.3, 0).setCollisionGroups(worldGroups),
        body,
      );
    }
    return { id: m.id, body };
  });
}
const cap = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
export function driveMachines(s: State, dt: number) {
  const list = s.level.route!.machines;
  const players = s.racers.map((r) => r.doll.part("pelvis").translation());
  const brake = (x: number, y: number, z: number) =>
    players.some((p) => Math.hypot(p.x - x, p.z - z) < 1.25 && Math.abs(p.y - y - 0.7) < 1);
  for (let i = 0; i < list.length; i++) {
    const m = list[i],
      [x, y, z] = m.at,
      size = m.size,
      body = s.bodies.props[s.bodies.props.length - list.length + i].body;
    const cur = body.translation(),
      target = v3(x, y, z);
    const riders = players.filter(
      (p) =>
        Math.abs(p.x - cur.x) < size[0] / 2 && Math.abs(p.z - cur.z) < size[2] / 2 && Math.abs(p.y - cur.y - 1) < 0.85,
    );
    switch (m.kind) {
      case "lock": {
        const opening = s.latches[m.id].locked;
        target.y = cur.y + cap(y + (opening ? m.travel : 0) - cur.y, dt * 3.5);
        break;
      }
      case "sweeper":
      case "ram": {
        advanceTrap(s, m, body, dt);
        continue;
      }
      case "raft": {
        const tilt = cap(
          riders.reduce((a, p) => a + (p.z - z) * 0.12, 0),
          0.21,
        );
        const angle = 2 * Math.asin(body.rotation().x);
        body.setNextKinematicRotation(qPitch(angle + cap(tilt - angle, dt * 0.7)));
        break;
      }
      case "ring":
      case "wheel": {
        const mill = m.kind === "wheel";
        const slow = mill ? brake(-9, 14, 136) : brake(4.4, 64, 524);
        const q = body.rotation(),
          angle = 2 * Math.atan2(mill ? q.z : q.y, q.w) + dt * m.travel * (slow ? 0.08 : 1);
        body.setNextKinematicRotation(mill ? qRoll(angle) : qYaw(angle));
        break;
      }
      case "cart":
        target.x += Math.sin(s.time * 0.64) * m.travel;
        break;
      case "ferry":
        target.x += Math.sin(s.time * 0.27) * m.travel;
        break;
      case "shutter": {
        target.y += m.travel * Math.min(1, Math.max(0, Math.sin(s.time * 0.85) + 0.55));
        if (target.y < cur.y && players.some((p) => Math.abs(p.z - z) < 1 && Math.abs(p.x - x) < 5)) target.y = cur.y;
        break;
      }
      case "sink":
        target.y = cur.y + cap(y + (riders.length ? -m.travel : m.travel) - cur.y, dt * 0.95);
        break;
      case "basket": {
        const ballast = s.bodies.props
          .filter((p) => p.id.startsWith("ballast"))
          .filter((p) => {
            const a = p.body.translation();
            return Math.abs(a.z - z) < 3.5 && Math.abs(a.x - x) < 3.5 && Math.abs(a.y - cur.y) < 2;
          }).length;
        const lift = !!riders.length && ballast < 2;
        target.y =
          cur.y +
          cap((lift ? y + m.travel : y) - cur.y, dt * (lift ? 1.9 - 0.2 * ballast - 0.08 * riders.length : 1.5));
        break;
      }
    }
    body.setNextKinematicTranslation(target);
  }
  s.racers.forEach((r, i) => {
    const p = players[i];
    if (
      !r.pilot.grounded ||
      Math.abs(p.x + 4) > 1.5 ||
      Math.abs(p.z - 137) > 1.5 ||
      Math.abs(p.y - 14.9) > 0.7 ||
      s.time - r.pilot.lastJump < 1
    )
      return;
    const extra = players.some((q) => q !== p && Math.hypot(q.x + 6.8, q.z - 137) < 1.4);
    for (const b of r.doll.bodies) {
      const mass = b.mass();
      b.applyImpulse(v3(-mass * 2, mass * (extra ? 15 : 12), mass * 5), true);
    }
    r.pilot.lastJump = s.time;
  });
}
