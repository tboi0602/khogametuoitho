import { GRAVITY, RAPIER, playerBit, propGroups, playerGroups, type RigidBody, type World } from "../physics";
import { add, clampLength, length, lookDirection, qConj, qMul, qPitch, qYaw, rotate, scale, sub, v3, type V3 } from "../math";
import { ARM_LENGTH, HAND_LOCAL, type Side } from "../ragdoll/anatomy";
import { armPitch, carryYaw, handPoint, lowerArm } from "../ragdoll/arms";
import { releaseGrip, updateGrip } from "../ragdoll/grab";
import { driveOrientation } from "../ragdoll/drive";
import type { Fighter, Round } from "./round";
import { COAL_LIMIT, inTender, onEngineCar } from "./maps/train";
import { explosiveSpecs, items, type ItemKind } from "./items";

/** Vertical offset from chest centre to the camera aim pivot (matches solo-renderer + camera-rig). */
export const CAMERA_AIM_HEIGHT = 0.69;

export const hands = ["L", "R"] as const;
export type Weapon = {
  id: number;
  kind: ItemKind;
  body: RigidBody;
  owner: string;
  source: string;
  launched?: boolean;
  fromEngine?: boolean;
  supply?: number;
  picked: number;
  thrownUntil: number;
  touching: Set<string>;
  carry: V3;
  fuseAt?: number;
  thrust?: V3;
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
    kind === "pebble" || kind === "boulder" || kind === "bomb" || kind === "coal"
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
      RAPIER.ColliderDesc.cuboid(0.62, 0.36, 0.34)
        .setTranslation(0, 0, 0.88)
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

// Require the hand to physically touch loose ground/world items, while allowing
// comfortable stand/case pickups when standing right next to a rack pedestal.
const PICKUP_LIMIT = ARM_LENGTH + 0.55;
const RACK_PICKUP_LIMIT = ARM_LENGTH + 1.04;
const TOUCH_RANGE = 0.3;
const RACK_TOUCH_RANGE = 1.42;
const SECOND_HAND_RANGE = 0.85;

function weaponTouchDistance(w: Weapon, hand: V3) {
  const local = rotate(qConj(w.body.rotation()), sub(hand, w.body.translation()));
  const [sx, sy, sz] = items[w.kind].size;
  if (w.kind === "pebble" || w.kind === "boulder" || w.kind === "bomb" || w.kind === "coal") {
    return Math.max(0, length(local) - sx / 2);
  }
  const dx = Math.max(0, Math.abs(local.x) - sx / 2);
  const dy = Math.max(0, Math.abs(local.y) - sy / 2);
  const dz = Math.max(0, Math.abs(local.z) - sz / 2);
  return Math.hypot(dx, dy, dz);
}

export function acquire(r: Round, f: Fighter, side: Side) {
  const { pilot, doll } = f;
  if (pilot.grips[side] || pilot.blocked[side] || !(side === "L" ? pilot.input.left : pilot.input.right)) return;
  const hand = handPoint(doll, side),
    gaze = lookDirection(pilot.input.yaw, pilot.input.pitch);
  const chest = doll.part("chest").translation();
  // Reach a little farther only for an exposed, stunned passenger. Use
  // the normal line-of-sight check and the same physical grip joint.
  if (r.train) for (const other of r.fighters) {
    if (other === f || other.out || r.seconds >= other.health.stunnedUntil) continue;
    if (length(sub(chest, other.doll.part("chest").translation())) > 2.2) continue;
    if (updateGrip(r.world, doll, pilot, side, other.doll) === "grab") return;
  }
  let best = Infinity;
  let candidate: Weapon | undefined;
  let stand: Round["racks"][number] | undefined;
  function visible(pos: V3, w?: Weapon) {
    const toward = sub(pos, chest);
    const dist = w ? weaponTouchDistance(w, hand) : length(sub(pos, hand));
    const looseRange = r.bombTag || w?.kind === "coal" ? 0.91 : TOUCH_RANGE;
    const maxDist = w ? (w.owner ? SECOND_HAND_RANGE : looseRange) : RACK_TOUCH_RANGE;
    const halfSpan = w ? Math.max(...items[w.kind].size) / 2 : 0;
    const maxChest = (w ? PICKUP_LIMIT : RACK_PICKUP_LIMIT) + halfSpan;
    if (dist > maxDist || length(toward) > maxChest || toward.x * gaze.x + toward.z * gaze.z < -0.22 - halfSpan)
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
  // The mound itself is a supply. A nearby loose lump takes priority.
  const pile = r.train?.pile;
  const scoop = pile && !candidate && !stand && inTender(chest) && r.weapons.length < COAL_LIMIT
    ? pile.projectPoint(hand, false)?.point : undefined;
  const kind = stand?.kind ?? candidate?.kind ?? (scoop && visible(scoop) ? "coal" : undefined);
  if (!kind) return;
  const anchor = v3(0, 0, items[kind].handle);
  // Lift newly picked-up handled items slightly upward so crouching to grab ground weapons never clips into the floor.
  const rotation = qMul(qYaw(pilot.input.yaw), qPitch(-Math.max(0.05, pilot.input.pitch)));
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
      w = spawnWeapon(r.world, ++r.nextId, kind, target);
      r.weapons.push(w);
      if (stand) {
        if (r.train) w.supply = r.racks.indexOf(stand);
        stand.kind = null;
      }
    }
    w.body.setRotation(rotation, true);
    w.body.setTranslation(target, true);
    w.body.setLinvel(doll.part(lowerArm(side)).linvel(), true);
    w.carry = doll.part("pelvis").linvel();
    w.body.setAngvel(v3(), true);
    w.owner = w.source = f.person.id;
    w.picked = ++r.pickOrder;
    w.thrownUntil = 0;
    w.launched = false;
    if (kind === "coal") {
      w.fromEngine = false;
      w.body.setLinearDamping(0);
      w.body.setAngularDamping(1.1);
    }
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
  const gaze = lookDirection(yaw, pitch);
  const chest = f.doll.part("chest").translation();
  const camFocus = v3(chest.x, chest.y + CAMERA_AIM_HEIGHT, chest.z);
  // Raycast along the exact centre crosshair to converge the throw onto the aimed point.
  const hit = r.world.castRay(
    new RAPIER.Ray(camFocus, gaze),
    45,
    true,
    undefined,
    playerGroups(f.doll.seat),
    undefined,
    w.body,
  );
  const aimDist = hit && hit.timeOfImpact > 0.7 ? hit.timeOfImpact : 24;
  const target = add(camFocus, scale(gaze, aimDist));
  const from = w.body.translation();
  const delta = sub(target, from);
  const dist = length(delta);
  const dir = dist > 0.5 ? scale(delta, 1 / dist) : gaze;
  const speed = 11.5 * items[w.kind].throwSpeedMultiplier;
  const spec = explosiveSpecs[w.kind];
  if (spec?.rocketSpeed) {
    // Powered rocket flight: orient straight along the aimed trajectory with near-zero drop.
    const flat = Math.hypot(dir.x, dir.z);
    const rocketYaw = Math.atan2(dir.x, dir.z);
    const rocketPitch = Math.atan2(dir.y, Math.max(1e-4, flat));
    w.body.setRotation(qMul(qYaw(rocketYaw), qPitch(-rocketPitch)), true);
    w.body.setGravityScale(0.1, true);
    w.thrust = scale(dir, spec.rocketSpeed);
    w.body.setLinvel(w.thrust, true);
    w.body.setAngvel(v3(), true);
  } else {
    // Compensate gravity drop when aimed at a real target so throws hit right on the crosshair dot.
    const lift = hit ? 0.5 * Math.abs(GRAVITY) * Math.min(0.45, dist / Math.max(speed, 1)) : 0.08 * speed;
    const forwardCarry = Math.max(0, w.carry.x * dir.x + w.carry.y * dir.y + w.carry.z * dir.z);
    const velocity = v3(
      dir.x * (speed + forwardCarry * 0.4),
      dir.y * (speed + forwardCarry * 0.4) + lift,
      dir.z * (speed + forwardCarry * 0.4),
    );
    w.body.setLinvel(clampLength(velocity, 21), true);
    w.body.setAngvel(v3(), true);
  }
  w.fuseAt = spec ? r.seconds + spec.fuse : undefined;
  w.launched = true;
  if (r.train && w.kind === "coal") w.fromEngine = onEngineCar(f.doll.part("pelvis").translation(), f.pilot.grounded);
  w.thrownUntil = r.seconds + 2.5;
  w.owner = "";
  if (spec) {
    // Nudge explosives slightly ahead along launch dir and ignore thrower's own body briefly so they never clip the thrower's arm.
    w.body.setTranslation(add(from, scale(dir, 0.28)), true);
    groups(w, propGroups & ~playerBit(f.person.seat));
  } else {
    groups(w, propGroups);
  }
}

// Also handles grips lost to a knockout, escape or disconnection.
export function updateWeapons(r: Round, dt: number) {
  for (const w of r.weapons) {
    if (!w.owner) continue;
    const f = r.fighters.find((f) => f.person.id === w.owner);
    if (!f || f.out || !hands.some((side) => held(r, f, side) === w)) {
      w.owner = "";
      if (r.train && w.kind === "coal") {
        w.thrownUntil = r.seconds + 1.2;
        w.fromEngine = !!f && !f.out && onEngineCar(f.doll.part("pelvis").translation(), f.pilot.grounded);
      } else w.source = "";
      groups(w, propGroups);
      continue;
    }
    if (!dt) continue;
    // Keep the momentum of the swing, filtering single-tick oscillations of the hand joint.
    w.carry = add(w.carry, scale(sub(w.body.linvel(), w.carry), 1 - Math.exp(-dt * 16)));
    const pitch = armPitch(f.pilot.input.pitch);
    const yaw = carryYaw(f.doll, f.pilot);
    driveOrientation(
      w.body,
      qMul(qYaw(yaw), qPitch(-pitch - 0.08)),
      { stiffness: 340, damping: 36, maxTorque: w.kind === "hammer" ? 44 : 84 },
      dt,
      undefined,
      true,
    );
  }
}
