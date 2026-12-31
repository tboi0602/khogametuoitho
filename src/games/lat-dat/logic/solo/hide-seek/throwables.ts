import {
  GRAVITY,
  RAPIER,
  playerBit,
  playerGroups,
  propGroups,
  type RigidBody,
  type World,
} from "../../physics";
import {
  add,
  clampLength,
  length,
  lookDirection,
  qMul,
  qPitch,
  qYaw,
  scale,
  sub,
  v3,
  type V3,
} from "../../math";
import { HAND_LOCAL, type Side } from "../../ragdoll/anatomy";
import { armPitch, carryYaw, handPoint, lowerArm } from "../../ragdoll/arms";
import type { Ragdoll } from "../../ragdoll/body";
import { driveOrientation } from "../../ragdoll/drive";
import { releaseAll, releaseGrip } from "../../ragdoll/grab";
import { idleInput, type Pilot } from "../../ragdoll/pilot";
import { packRotation } from "../../snapshot";
import { canteen, football, gate, left, main, point, rear, roomsOf, shelter, storey, volleyball } from "../maps/school/plan";
import { SCHOOL_DOLL_SCALE, type Campus } from "./movement";

export type SchoolPropKind = "ball" | "eraser" | "book" | "bottle" | "cone" | "slipper" | "stone";

export type SchoolPropSpec = {
  label: string;
  /** Physical collider dimensions [x, y, z] in metres (sphere uses x as diameter). */
  size: readonly [number, number, number];
  spherical?: boolean;
  mass: number;
  throwSpeed: number;
  stunSeconds: number;
};

export const SCHOOL_PROP_SPECS: Record<SchoolPropKind, SchoolPropSpec> = {
  ball: { label: "Quả bóng", size: [0.34, 0.34, 0.34], spherical: true, mass: 0.75, throwSpeed: 14.2, stunSeconds: 2.3 },
  eraser: { label: "Đồ lau bảng", size: [0.28, 0.14, 0.16], mass: 0.65, throwSpeed: 14.6, stunSeconds: 2.1 },
  book: { label: "Chồng sách", size: [0.32, 0.16, 0.24], mass: 1.15, throwSpeed: 13.0, stunSeconds: 2.5 },
  bottle: { label: "Bình nước", size: [0.16, 0.32, 0.16], mass: 0.85, throwSpeed: 14.0, stunSeconds: 2.2 },
  cone: { label: "Chóp thể dục", size: [0.34, 0.42, 0.34], mass: 1.1, throwSpeed: 12.6, stunSeconds: 2.4 },
  slipper: { label: "Dép tổ ong", size: [0.18, 0.11, 0.34], mass: 0.55, throwSpeed: 15.2, stunSeconds: 2.2 },
  stone: { label: "Cục đá", size: [0.24, 0.24, 0.24], spherical: true, mass: 1.4, throwSpeed: 13.8, stunSeconds: 2.6 },
};

export type SchoolProp = {
  id: number;
  kind: SchoolPropKind;
  body: RigidBody;
  owner: string;
  source: string;
  pickedAt: number;
  thrownUntil: number;
  launched: boolean;
  carry: V3;
  touching: Set<string>;
};

export type PackedSchoolProp = {
  id: number;
  kind: SchoolPropKind;
  /** World translation (m) and packed quaternion (same bit format as ragdoll snapshots). */
  x: number;
  y: number;
  z: number;
  q: number;
  held: boolean;
  sleeping: boolean;
};

export type PropActor = {
  id: string;
  name: string;
  seat: number;
  away: boolean;
  jailed: boolean;
  stunnedUntil: number;
  immuneUntil: number;
  doll?: Ragdoll;
  pilot?: Pilot;
};

export type PropHitEvent = {
  throwerId: string;
  victimId: string;
  kind: SchoolPropKind;
  stunSeconds: number;
};

const HANDS: readonly Side[] = ["L", "R"];
const CAMERA_AIM_LIFT = 0.52;
const PICKUP_HAND_RANGE = 0.62;
const PICKUP_CHEST_RANGE = 1.75;
const MIN_STUN_SPEED = 3.2;

type PropSpot = { kind: SchoolPropKind; x: number; y: number; z: number };

/**
 * Carefully curated, unobstructed spawn points scattered across every zone of THCS Nguyễn Thái Bình:
 * courtyard, flagpole square, main building corridors & 2nd-floor classrooms (Lớp A-D), Dãy trái,
 * Dãy cuối / Thư viện, Mái che cạnh phòng Âm nhạc, Căn tin, sports fields, lawns & main gate!
 */
export function schoolPropSpots(): PropSpot[] {
  const spots: PropSpot[] = [
    // Central courtyard, Flagpole square & front lawns
    { kind: "ball", x: -4.2, y: 0, z: -2.0 },
    { kind: "ball", x: 5.0, y: 0, z: 3.2 },
    { kind: "cone", x: -7.6, y: 0, z: 8.6 },
    { kind: "bottle", x: 9.6, y: 0, z: 14.2 },
    { kind: "stone", x: 7.4, y: 0, z: -15.5 },
    { kind: "slipper", x: -10.5, y: 0, z: -11.8 },
    { kind: "stone", x: 14.5, y: 0, z: -34.5 },
    { kind: "cone", x: -9.8, y: 0, z: -35.5 },
    { kind: "ball", x: 1.5, y: 0, z: -42.0 },
    { kind: "bottle", x: 16.5, y: 0, z: -60.6 },
    // Main building ground corridor & stage front
    { kind: "book", x: -12.0, y: main.base, z: point(main, -12, 3.3).z },
    { kind: "eraser", x: 13.5, y: main.base, z: point(main, 13.5, 3.3).z },
    // Main building 2nd-floor balcony & Lớp A-D upstairs!
    { kind: "eraser", ...point(main, -16.5, 3.3), y: main.base + storey },
    { kind: "book", ...point(main, -6.5, 3.3), y: main.base + storey },
    { kind: "bottle", ...point(main, 8.0, 3.3), y: main.base + storey },
    { kind: "slipper", ...point(main, 18.5, 3.3), y: main.base + storey },
    // Dãy trái veranda & classrooms (Hội đồng -> Lớp A-E -> Âm nhạc)
    { kind: "book", ...point(left, -36, 3.4), y: left.base },
    { kind: "eraser", ...point(left, -6, 3.4), y: left.base },
    { kind: "bottle", ...point(left, 18, 3.4), y: left.base },
    { kind: "eraser", ...point(left, 40, 3.4), y: left.base },
    // Mái che cạnh phòng Âm nhạc & Dãy cuối / Thư viện
    { kind: "bottle", x: shelter.x - 1.8, y: 0, z: shelter.z - 0.8 },
    { kind: "book", ...point(rear, -14, 3.3), y: rear.base },
    { kind: "book", ...point(rear, 16, 3.3), y: rear.base },
    // Sports fields (football & volleyball), Canteen, Gate & rear lawn
    { kind: "ball", x: football.x + 2.5, y: 0, z: football.z - 3.5 },
    { kind: "cone", x: football.x - 6.0, y: 0, z: football.z + 6.5 },
    { kind: "ball", x: volleyball.x + 4.0, y: 0, z: volleyball.z + 2.5 },
    { kind: "slipper", ...point(canteen, 3.2, 6.2), y: 0 },
    { kind: "stone", ...point(gate, -3.5, 4.2), y: 0 },
  ];

  // Add one extra chalk eraser inside two upstairs classrooms (`Lớp A` & `Lớp D`) for indoor chases
  const upstairs = roomsOf(main).filter((r) => r.floor === 1);
  if (upstairs[0]) spots.push({ kind: "eraser", ...point(upstairs[0], -1.2, -1.6), y: upstairs[0].y });
  if (upstairs[3]) spots.push({ kind: "book", ...point(upstairs[3], 1.2, -1.6), y: upstairs[3].y });

  return spots;
}

function setPropGroups(prop: SchoolProp, mask: number) {
  for (let i = 0; i < prop.body.numColliders(); i++) prop.body.collider(i).setCollisionGroups(mask);
}

/** Spawns all scattered pickupable & throwable objects cleanly resting on verified campus floors. */
export function spawnSchoolProps(world: World, space: Campus): SchoolProp[] {
  const out: SchoolProp[] = [];
  let nextId = 1;
  for (const spot of schoolPropSpots()) {
    const floor = space.floorAt(spot.x, spot.z, spot.y);
    const y = floor !== null ? floor : spot.y;
    const spec = SCHOOL_PROP_SPECS[spot.kind];
    const [sx, sy, sz] = spec.size;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setCcdEnabled(true)
        .setTranslation(spot.x, y + sy / 2 + 0.03, spot.z)
        .setLinearDamping(0.35)
        .setAngularDamping(1.25)
        .setUserData({ handheld: true, schoolProp: nextId }),
    );
    const shape = spec.spherical
      ? RAPIER.ColliderDesc.ball(sx / 2)
      : RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2);
    world.createCollider(
      shape
        .setMass(spec.mass)
        .setFriction(0.82)
        .setRestitution(spot.kind === "ball" ? 0.58 : 0.16)
        .setCollisionGroups(propGroups),
      body,
    );
    out.push({
      id: nextId++,
      kind: spot.kind,
      body,
      owner: "",
      source: "",
      pickedAt: 0,
      thrownUntil: 0,
      launched: false,
      carry: v3(),
      touching: new Set(),
    });
  }
  return out;
}

export function removeSchoolProps(world: World, props: SchoolProp[]) {
  for (const p of props) {
    if (world.bodies.contains(p.body.handle)) world.removeRigidBody(p.body);
  }
}

export function heldSchoolProp(props: readonly SchoolProp[], pilot: Pilot, side: Side): SchoolProp | undefined {
  const grip = pilot.grips[side];
  return grip ? props.find((p) => p.body.handle === grip.body.handle) : undefined;
}

export function latestHeldProp(props: readonly SchoolProp[], pilot: Pilot): SchoolProp | undefined {
  const l = heldSchoolProp(props, pilot, "L");
  const r = heldSchoolProp(props, pilot, "R");
  return l && (!r || l.pickedAt >= r.pickedAt) ? l : r;
}

export function isHoldingSchoolProp(props: readonly SchoolProp[], personId: string): boolean {
  return props.some((p) => p.owner === personId);
}

/** Finds the closest loose throwable prop within easy pickup reach (used for HUD floating prompt). */
export function findNearestThrowable(
  props: readonly SchoolProp[],
  pos: { x: number; y: number; z: number },
  maxDist = 1.9,
): { id: number; kind: SchoolPropKind; label: string; x: number; y: number; z: number } | null {
  let best: SchoolProp | null = null;
  let bestDist = maxDist;
  for (const p of props) {
    if (p.owner || p.launched) continue;
    const t = p.body.translation();
    const d = Math.hypot(t.x - pos.x, t.z - pos.z);
    if (d < bestDist && Math.abs(t.y - (pos.y + 0.5)) < 1.35) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return null;
  const t = best.body.translation();
  return {
    id: best.id,
    kind: best.kind,
    label: SCHOOL_PROP_SPECS[best.kind].label,
    x: t.x,
    y: t.y + SCHOOL_PROP_SPECS[best.kind].size[1] * 0.65,
    z: t.z,
  };
}

/**
 * Picks up a nearby loose throwable prop into the player's Left or Right hand when holding mouse button,
 * using Lật Đật's native physical spherical hand joint!
 */
export function acquireSchoolProp(
  world: World,
  props: readonly SchoolProp[],
  actor: PropActor,
  side: Side,
  elapsed: number,
): boolean {
  const { doll, pilot } = actor;
  if (!doll || !pilot || actor.jailed || elapsed < actor.stunnedUntil) return false;
  if (pilot.grips[side] || pilot.blocked[side]) return false;
  if (!(side === "L" ? pilot.input.left : pilot.input.right)) return false;

  const hand = handPoint(doll, side);
  const chest = doll.part("chest").translation();
  const gaze = lookDirection(pilot.input.yaw, pilot.input.pitch);

  let best: SchoolProp | undefined;
  let bestScore = Infinity;

  for (const prop of props) {
    if (prop.owner && prop.owner !== actor.id) continue;
    if (!prop.owner && elapsed < prop.thrownUntil && length(prop.body.linvel()) > 2.2) continue;
    const pos = prop.body.translation();
    const distHand = length(sub(pos, hand));
    const toward = sub(pos, chest);
    const distChest = length(toward);
    if (distHand > PICKUP_HAND_RANGE && distChest > PICKUP_CHEST_RANGE) continue;
    if (distChest > PICKUP_CHEST_RANGE + 0.35) continue;
    if (toward.x * gaze.x + toward.z * gaze.z < -0.25 && distHand > 0.45) continue;
    if (
      distChest > 0.15 &&
      world.castRay(new RAPIER.Ray(chest, toward), 0.96, true, undefined, playerGroups(doll.seat), undefined, prop.body)
    ) {
      continue;
    }
    const score = distHand + (prop.owner ? 0.5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = prop;
    }
  }
  if (!best) return false;

  const s = doll.scale;
  if (!best.owner) {
    const rot = qMul(qYaw(pilot.input.yaw), qPitch(-Math.max(0.05, pilot.input.pitch)));
    best.body.wakeUp();
    best.body.setRotation(rot, true);
    best.body.setTranslation(hand, true);
    best.body.setLinvel(doll.part(lowerArm(side)).linvel(), true);
    best.body.setAngvel(v3(), true);
    best.carry = doll.part("pelvis").linvel();
    best.owner = best.source = actor.id;
    best.pickedAt = elapsed;
    best.thrownUntil = 0;
    best.launched = false;
    best.touching.clear();
    setPropGroups(best, propGroups & ~playerBit(actor.seat));
  }

  const joint = world.createImpulseJoint(
    RAPIER.JointData.spherical(scale(v3(...HAND_LOCAL), s), v3(0, 0, 0)),
    doll.part(lowerArm(side)),
    best.body,
    true,
  );
  joint.setContactsEnabled(false);
  pilot.grips[side] = { joint, body: best.body, carried: true };
  return true;
}

/** Throws the player's currently held prop straight toward their crosshair with gravity compensation! */
export function throwSchoolProp(
  world: World,
  props: readonly SchoolProp[],
  actor: PropActor,
  elapsed: number,
): SchoolProp | null {
  const { doll, pilot } = actor;
  if (!doll || !pilot) return null;
  const prop = latestHeldProp(props, pilot);
  if (!prop) return null;

  for (const side of HANDS) {
    if (heldSchoolProp(props, pilot, side) === prop) {
      releaseGrip(world, pilot, side);
      pilot.blocked[side] = true;
    }
  }

  const { yaw, pitch } = pilot.input;
  const gaze = lookDirection(yaw, pitch);
  const chest = doll.part("chest").translation();
  const camFocus = v3(chest.x, chest.y + CAMERA_AIM_LIFT * doll.scale, chest.z);
  const hit = world.castRay(
    new RAPIER.Ray(camFocus, gaze),
    42,
    true,
    undefined,
    playerGroups(doll.seat),
    undefined,
    prop.body,
  );
  const aimDist = hit && hit.timeOfImpact > 0.7 ? hit.timeOfImpact : 22;
  const target = add(camFocus, scale(gaze, aimDist));
  const from = prop.body.translation();
  const delta = sub(target, from);
  const dist = length(delta);
  const dir = dist > 0.4 ? scale(delta, 1 / dist) : gaze;

  const spec = SCHOOL_PROP_SPECS[prop.kind];
  const speed = spec.throwSpeed;
  const lift = hit ? 0.5 * Math.abs(GRAVITY) * Math.min(0.45, dist / Math.max(speed, 1)) : 0.1 * speed;
  const forwardCarry = Math.max(0, prop.carry.x * dir.x + prop.carry.y * dir.y + prop.carry.z * dir.z);
  const vel = clampLength(
    v3(
      dir.x * (speed + forwardCarry * 0.35),
      dir.y * (speed + forwardCarry * 0.35) + lift,
      dir.z * (speed + forwardCarry * 0.35),
    ),
    20,
  );

  prop.body.wakeUp();
  prop.body.setTranslation(add(from, scale(dir, 0.22)), true);
  prop.body.setLinvel(vel, true);
  prop.body.setAngvel(v3(dir.z * 7, 3, -dir.x * 7), true);
  prop.owner = "";
  prop.source = actor.id;
  prop.launched = true;
  prop.thrownUntil = elapsed + 2.6;
  prop.touching.clear();
  // Keep thrower's bit ignored briefly so fast projectiles never snag on the thrower's own hand
  setPropGroups(prop, propGroups & ~playerBit(actor.seat));
  return prop;
}

/**
 * Updates held prop orientation before physics step, and detects high-speed projectile impacts after step
 * to stun hit players/bots and return hit metadata for carry-drop & announcement handling.
 */
export function prepareHeldSchoolProps(
  world: World,
  props: readonly SchoolProp[],
  actors: readonly PropActor[],
  dt: number,
  elapsed: number,
) {
  for (const prop of props) {
    if (!prop.owner) {
      if (prop.launched && elapsed >= prop.thrownUntil) {
        prop.launched = false;
        prop.source = "";
        setPropGroups(prop, propGroups);
      } else if (prop.launched && elapsed > prop.thrownUntil - 2.35) {
        // Re-enable full collision with thrower after 0.25s flight clearance
        setPropGroups(prop, propGroups);
      }
      continue;
    }

    const holder = actors.find((a) => a.id === prop.owner && !a.away && a.doll && a.pilot);
    if (
      !holder ||
      !holder.doll ||
      !holder.pilot ||
      holder.jailed ||
      elapsed < holder.stunnedUntil ||
      !HANDS.some((side) => heldSchoolProp(props, holder.pilot!, side) === prop)
    ) {
      prop.owner = "";
      prop.source = "";
      setPropGroups(prop, propGroups);
      continue;
    }

    prop.carry = add(prop.carry, scale(sub(prop.body.linvel(), prop.carry), 1 - Math.exp(-dt * 16)));
    const pitch = armPitch(holder.pilot.input.pitch);
    const yaw = carryYaw(holder.doll, holder.pilot);
    driveOrientation(
      prop.body,
      qMul(qYaw(yaw), qPitch(-pitch - 0.08)),
      { stiffness: 260, damping: 28, maxTorque: 28 },
      dt,
      undefined,
      true,
    );
  }
}

export function resolveSchoolPropHits(
  world: World,
  props: readonly SchoolProp[],
  actors: readonly PropActor[],
  elapsed: number,
): PropHitEvent[] {
  const hits: PropHitEvent[] = [];

  for (const prop of props) {
    if (!prop.launched || prop.owner || !prop.source || elapsed >= prop.thrownUntil) continue;
    const vel = prop.body.linvel();
    const speed = length(vel);
    if (speed < MIN_STUN_SPEED) {
      if (speed < 1.1) {
        prop.launched = false;
        prop.source = "";
        setPropGroups(prop, propGroups);
      }
      continue;
    }

    const pPos = prop.body.translation();
    const hitRadius = Math.max(...SCHOOL_PROP_SPECS[prop.kind].size) * 0.55 + 0.42 * SCHOOL_DOLL_SCALE;

    for (const victim of actors) {
      if (victim.away || victim.jailed || !victim.doll || !victim.pilot) continue;
      if (victim.id === prop.source || prop.touching.has(victim.id)) continue;

      // Fast proximity + body distance test (works cleanly even when CCD bounces slightly in 1 substep!)
      const chest = victim.doll.part("chest").translation();
      const head = victim.doll.part("head").translation();
      const pelvis = victim.doll.part("pelvis").translation();
      const d = Math.min(
        length(sub(pPos, chest)),
        length(sub(pPos, head)),
        length(sub(pPos, pelvis)),
      );
      if (d > hitRadius) continue;

      prop.touching.add(victim.id);
      prop.launched = false;
      prop.thrownUntil = 0;
      setPropGroups(prop, propGroups);

      // Deflect projectile slightly on impact so it feels tactile and solid!
      prop.body.setLinvel(v3(-vel.x * 0.28, Math.max(1.8, vel.y * 0.25 + 1.8), -vel.z * 0.28), true);

      if (elapsed < victim.immuneUntil) break;

      const stunSeconds = SCHOOL_PROP_SPECS[prop.kind].stunSeconds;
      victim.stunnedUntil = Math.max(victim.stunnedUntil, elapsed + stunSeconds);
      victim.immuneUntil = victim.stunnedUntil + 1.0;

      // Release anything the stunned victim was holding & apply comical ragdoll knockback!
      releaseAll(world, victim.pilot);
      victim.pilot.input = idleInput(victim.pilot.facing);
      const flat = Math.hypot(vel.x, vel.z) || 1;
      const knock = v3((vel.x / flat) * 4.4, 2.2, (vel.z / flat) * 4.4);
      for (const body of victim.doll.bodies) {
        body.applyImpulse(scale(knock, body.mass()), true);
      }

      hits.push({
        throwerId: prop.source,
        victimId: victim.id,
        kind: prop.kind,
        stunSeconds,
      });
      break;
    }
  }

  return hits;
}

export function packSchoolProps(props: readonly SchoolProp[]): PackedSchoolProp[] {
  return props.map((p) => {
    const t = p.body.translation();
    const r = p.body.rotation();
    return {
      id: p.id,
      kind: p.kind,
      x: Math.round(t.x * 1000) / 1000,
      y: Math.round(t.y * 1000) / 1000,
      z: Math.round(t.z * 1000) / 1000,
      q: packRotation(r.x, r.y, r.z, r.w),
      held: !!p.owner,
      sleeping: !p.owner && !p.launched && p.body.isSleeping(),
    };
  });
}
