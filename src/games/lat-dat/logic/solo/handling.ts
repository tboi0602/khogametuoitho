import { RAPIER, playerBit, propGroups, playerGroups, type RigidBody, type World } from "../physics";
import { add, clampLength, length, lookDirection, qMul, qPitch, qYaw, rotate, scale, sub, v3, type V3 } from "../math";
import { HAND_LOCAL, type Side } from "../ragdoll/anatomy";
import { handPoint, lowerArm } from "../ragdoll/arms";
import { releaseGrip } from "../ragdoll/grab";
import { driveOrientation } from "../ragdoll/drive";
import type { Fighter, Round } from "./round";
import { items, type ItemKind } from "./items";

export const hands = ["L", "R"] as const;
export type Weapon = {
  id: number;
  kind: ItemKind;
  body: RigidBody;
  owner: string;
  source: string;
  picked: number;
  thrownUntil: number;
  touching: Set<string>;
  carry: V3;
};

export function spawnWeapon(world: World, id: number, kind: ItemKind, pos: V3): Weapon {
  const {
    mass,
    size: [x, y, z],
  } = items[kind];
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setCcdEnabled(true)
      .setTranslation(pos.x, pos.y, pos.z)
      .setAngularDamping(1.1)
      .setUserData({ handheld: true }),
  );
  const shape =
    kind === "pebble" || kind === "boulder"
      ? RAPIER.ColliderDesc.ball(x / 2)
      : RAPIER.ColliderDesc.cuboid(x / 2, y / 2, z / 2);
  world.createCollider(
    shape
      .setMass(kind === "hammer" ? mass * 0.25 : mass)
      .setFriction(0.8)
      .setCollisionGroups(propGroups),
    body,
  );
  if (kind === "hammer")
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.44, 0.25, 0.24)
        .setTranslation(0, 0, 0.59)
        .setMass(mass * 0.75)
        .setCollisionGroups(propGroups),
      body,
    );
  return {
    id,
    kind,
    body,
    owner: "",
    source: "",
    picked: 0,
    thrownUntil: 0,
    touching: new Set(),
    carry: v3(),
  };
}

function groups(w: Weapon, mask: number) {
  for (let i = 0; i < w.body.numColliders(); i++) w.body.collider(i).setCollisionGroups(mask);
}

export function held(r: Round, f: Fighter, side: Side) {
  const grip = f.pilot.grips[side];
  return grip && r.weapons.find((w) => w.body === grip.body);
}
export function latest(r: Round, f: Fighter) {
  const l = held(r, f, "L"),
    right = held(r, f, "R");
  return l && (!right || l.picked > right.picked) ? l : right;
}

// Assist only a near, visible pickup. A short arm cannot reach the ground from a standing pose.
export function acquire(r: Round, f: Fighter, side: Side) {
  const { pilot, doll } = f;
  if (pilot.grips[side] || pilot.blocked[side] || !(side === "L" ? pilot.input.left : pilot.input.right)) return;
  const hand = handPoint(doll, side),
    gaze = lookDirection(pilot.input.yaw, pilot.input.pitch);
  const chest = doll.part("chest").translation();
  let best = Infinity;
  let candidate: Weapon | undefined;
  let stand: Round["racks"][number] | undefined;
  function visible(pos: V3, w?: Weapon) {
    const toward = sub(pos, chest);
    const dist = length(sub(pos, hand));
    if (dist > (w?.owner ? 0.9 : 1.42) || length(toward) > 1.95 || toward.x * gaze.x + toward.z * gaze.z < -0.18)
      return false;
    const score = dist + (w?.owner ? 0.45 : 0);
    if (
      score >= best ||
      r.world.castRay(new RAPIER.Ray(chest, toward), 0.98, true, undefined, playerGroups(doll.seat), undefined, w?.body)
    )
      return false;
    best = score;
    return true;
  }
  for (const w of r.weapons) {
    if (w.owner && w.owner !== f.person.id) continue;
    if (!w.owner && r.seconds < w.thrownUntil && length(w.body.linvel()) > 2) continue;
    if (visible(w.body.translation(), w)) candidate = w;
  }
  for (const slot of r.racks) {
    if (slot.kind && !slot.glass && visible(slot.at)) stand = slot;
  }
  const kind = stand?.kind ?? candidate?.kind;
  if (!kind) return;
  const anchor = v3(0, 0, items[kind].handle);
  const rotation = qMul(qYaw(pilot.input.yaw), qPitch(-pilot.input.pitch));
  let w = stand ? undefined : candidate;
  if (!w?.owner) {
    const target = sub(hand, rotate(rotation, anchor));
    if (
      r.world.castRay(
        new RAPIER.Ray(hand, sub(target, hand)),
        1,
        true,
        undefined,
        playerGroups(doll.seat),
        undefined,
        w?.body,
      )
    )
      return;
    if (!w) {
      if (!stand) return;
      w = spawnWeapon(r.world, ++r.nextId, kind, target);
      r.weapons.push(w);
      stand.kind = null;
    }
    w.body.setRotation(rotation, true);
    w.body.setTranslation(target, true);
    w.body.setLinvel(doll.part(lowerArm(side)).linvel(), true);
    w.carry = doll.part("pelvis").linvel();
    w.body.setAngvel(v3(), true);
    w.owner = w.source = f.person.id;
    w.picked = ++r.pickOrder;
    w.thrownUntil = 0;
    w.touching.clear();
    groups(w, propGroups & ~playerBit(f.person.seat));
  } else anchor.z += 0.15;
  const joint = r.world.createImpulseJoint(
    RAPIER.JointData.spherical(v3(...HAND_LOCAL), anchor),
    doll.part(lowerArm(side)),
    w.body,
    true,
  );
  joint.setContactsEnabled(false);
  pilot.grips[side] = { joint, body: w.body, carried: true };
}

export function launch(r: Round, f: Fighter) {
  const w = latest(r, f);
  if (!w) return;
  for (const side of hands)
    if (held(r, f, side) === w) {
      releaseGrip(r.world, f.pilot, side);
      f.pilot.blocked[side] = true;
    }
  const { yaw, pitch } = f.pilot.input;
  const boost = scale(lookDirection(yaw, pitch + 0.12), 10 * items[w.kind].throwSpeedMultiplier);
  w.body.setLinvel(clampLength(add(w.carry, boost), 21), true);
  w.thrownUntil = r.seconds + 2.5;
  w.owner = "";
  groups(w, propGroups);
}

// Also handles grips lost to a knockout, escape or disconnection.
export function updateWeapons(r: Round, dt: number) {
  for (const w of r.weapons) {
    if (!w.owner) continue;
    const f = r.fighters.find((f) => f.person.id === w.owner);
    if (!f || f.out || !hands.some((side) => held(r, f, side) === w)) {
      w.owner = w.source = "";
      groups(w, propGroups);
      continue;
    }
    if (!dt) continue;
    // Keep the momentum of the swing, filtering single-tick oscillations of the hand joint.
    w.carry = add(w.carry, scale(sub(w.body.linvel(), w.carry), 1 - Math.exp(-dt * 16)));
    const { yaw, pitch } = f.pilot.input;
    driveOrientation(
      w.body,
      qMul(qYaw(yaw), qPitch(-pitch - 0.12)),
      { stiffness: 310, damping: 27, maxTorque: w.kind === "hammer" ? 23 : 48 },
      dt,
    );
  }
}
