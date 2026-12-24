import { RAPIER, propGroups, type RigidBody, type World } from "../physics";
import { v3, type V3, wrapAngle } from "../math";
import type { State } from "../rules";
import { moveVector } from "../ragdoll/stride";
import type { Breeze, PropSpec, Wing } from "./cloud-isle";
import type { Pilot } from "../ragdoll/pilot";

export function buildWing(world: World, spec: PropSpec) {
  // Park the grip at shoulder height until its first owner takes it from the stand.
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(...spec.at)
      .setCcdEnabled(true)
      .enabledRotations(false, true, false)
      .setAngularDamping(6)
      .setUserData({ wing: spec.wing, prop: spec.id }),
  );
  const box = (w: number, h: number, d: number, y: number, mass: number) =>
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(0, y, 0)
        .setMass(mass)
        .setFriction(0.48)
        .setCollisionGroups(propGroups),
      body,
    );
  box(1.56, 0.14, 0.14, 0, spec.mass * 0.42);
  box(spec.wing === "glider" ? 3.4 : 2.3, 0.16, 1.5, 1.38, spec.mass * 0.58);
  return body;
}

const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));
export function windAt(fields: Breeze[], p: V3) {
  let strongest = 0;
  const out = v3();
  for (const f of fields) {
    const dy = p.y - f.at[1],
      dz = p.z - f.at[2];
    if (dy < -1 || dy > f.height || Math.abs(dz) > f.radius) continue;
    const t = Math.min(1, dy + 1, (f.height - dy) / 2, (f.radius - Math.hypot(p.x - f.at[0], dz)) / 2);
    const score = t * Math.hypot(...f.flow);
    if (score > strongest) {
      strongest = score;
      out.x = f.flow[0] * t;
      out.y = f.flow[1] * t;
      out.z = f.flow[2] * t;
    }
  }
  return out;
}

export function fly(body: RigidBody, wing: Wing, pilots: Pilot[], wind: V3, dt: number) {
  const speed = body.linvel();
  let dx = 0,
    dz = 0,
    hands = 0;
  for (const pilot of pilots) {
    const move = moveVector(pilot);
    dx += move.x;
    dz += move.z;
    hands += Number(pilot.grips.L?.body === body) + Number(pilot.grips.R?.body === body);
  }
  const n = Math.max(1, Math.hypot(dx, dz));
  const travel = wing === "glider" ? 7 : wing === "kite" ? 4.6 : 2.8;
  const drag = wing === "parasol" ? 160 : wing === "kite" ? 95 : 84;
  const relative = wind.y - speed.y;
  const glide = wing === "glider" ? Math.min(480, Math.hypot(speed.x - wind.x, speed.z - wind.z) * 68) : 0;
  const lift = clamp(drag * relative + glide, wing === "kite" ? 820 : 760);
  const ax = clamp((wind.x + (dx * travel) / n - speed.x) * 43, 300);
  const az = clamp((wind.z + (dz * travel) / n - speed.z) * 43, 300);
  // A single force per body, even if four hands are attached. Load travels through the joints.
  body.applyImpulse(v3(ax * dt, lift * dt, az * dt), true);
  const q = body.rotation();
  const err = wrapAngle(pilots[0].input.yaw - 2 * Math.atan2(q.y, q.w));
  body.applyTorqueImpulse(
    v3(0, clamp(err * (hands > 1 ? 48 : 18) - body.angvel().y * (hands > 1 ? 9 : 4), 30) * dt, 0),
    true,
  );
}

export function driveFlight(s: State, dt: number) {
  const route = s.level.route!;
  const holders = new Map<RigidBody, Pilot[]>();
  for (const racer of s.racers) {
    for (const grip of [racer.pilot.grips.L, racer.pilot.grips.R]) {
      if (!grip) continue;
      const group = holders.get(grip.body);
      if (!group) holders.set(grip.body, [racer.pilot]);
      else if (!group.includes(racer.pilot)) group.push(racer.pilot);
    }
    const pelvis = racer.doll.part("pelvis"),
      p = pelvis.translation();
    const w = windAt(route.wind, p);
    if (w.y || w.x || w.z) {
      // Crosswind nudges the body. Only a sail can turn an updraft into flight.
      pelvis.applyImpulse(v3(w.x * 12 * dt, 0, w.z * 4 * dt), true);
    }
  }
  for (let i = 0; i < s.level.props.length; i++) {
    const spec = s.level.props[i];
    if (!spec.wing) continue;
    const prop = s.bodies.props[i],
      b = prop.body;
    const pilots = holders.get(b);
    if (!pilots && !b.isDynamic()) continue;
    const p = b.translation();
    if (pilots) {
      prop.loose = 0;
      if (!b.isDynamic()) b.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      fly(b, spec.wing, pilots, windAt(route.wind, p), dt);
    } else {
      prop.loose = (prop.loose ?? 0) + dt;
      if (prop.loose < 7 && p.y > spec.at[1] - 10) continue;
      const [x, y, z] = spec.at;
      if (
        s.racers.some((r) => {
          const h = r.doll.part("chest").translation();
          return Math.hypot(h.x - x, h.y - y, h.z - z) < 1.45;
        })
      )
        continue;
      b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      b.setTranslation(v3(x, y, z), true);
      b.setNextKinematicTranslation(v3(x, y, z));
      b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      b.setLinvel(v3(), true);
      b.setAngvel(v3(), true);
      s.reset++;
    }
  }
}
