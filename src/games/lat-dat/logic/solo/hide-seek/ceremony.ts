import { HATS, MINIMAL_NOSE, defaultLook, type Look } from "../../look";
import { idleInput, createPilot, type Pilot } from "../../ragdoll/pilot";
import { createRagdoll, removeRagdoll, type Ragdoll } from "../../ragdoll/body";
import { v3, wrapAngle } from "../../math";
import type { World } from "../../physics";
import { packBodies } from "../../snapshot";
import { SCHOOL_DOLL_SCALE, type Campus } from "./movement";

export type CeremonyRole = "flag" | "escort" | "drum" | "trumpet";

export type CeremonySpec = {
  id: string;
  role: CeremonyRole;
  /** Center-back drummer wears the huge tilted bass drum (`trống cái`), other 4 wear snare drums (`trống con`). */
  bigDrum?: boolean;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  look: Look;
};

export type CeremonyMember = CeremonySpec & {
  x: number;
  y: number;
  z: number;
  yaw: number;
  doll: Ragdoll;
  pilot: Pilot;
  /** True when settled upright in formation with no nearby players (bodies put to Rapier sleep for 60 FPS!). */
  sleeping: boolean;
  settledFor: number;
  /** Cached packed ragdoll transforms reused while sleeping to avoid 1,000+ WASM calls/frame. */
  cachedBodies: number[];
  /** Tracks progress while walking back to spot so bumped/dragged NPCs detour smoothly around obstacles. */
  lastCheckAt: number;
  lastDist: number;
  detourDir: number;
  detourUntil: number;
};

const CEREMONY_YAW = Math.PI; // Facing -Z (looking out across the courtyard toward the Flagpole)
const WAKE_RADIUS_SQ = 3.4 * 3.4;
const SETTLE_TIME = 0.95;

function ceremonyLook(index: number, female: boolean): Look {
  const maleStyles = [1, 4, 20, 23, 26, 30];
  const femaleStyles = [5, 7, 17, 18, 28, 29];
  const styles = female ? femaleStyles : maleStyles;
  return {
    ...defaultLook(index),
    body: female ? 1 : 0,
    skin: index % 3 === 0 ? 0 : 1,
    hair: index % 2 === 0 ? 0 : 11,
    style: styles[index % styles.length],
    outfit: 0,
    shirt: 5,
    pants: 13,
    cut: 6,
    hat: 0 % HATS.length,
    glasses: 0,
    face: index % 3 === 0 ? 4 : index % 3 === 1 ? 0 : 5,
    nose: female ? MINIMAL_NOSE : 0,
  };
}

/**
 * Authentic THCS Nguyễn Thái Bình Đội Nghi Lễ standing in the open assembly square
 * directly in front of the main stage banner, facing the courtyard & Flagpole:
 * - Front center (1): Flag bearer holding the red flag (`z = 11.2`)
 * - Flanking left & right (2): Honor escorts with empty hands (`z = 11.9`)
 * - Front band row (5): Trumpeters (`kèn đứng trên`, `z = 13.6`, staggered `so le`)
 * - Back band row (5): Drummers (`trống đứng dưới / đứng sau`, `z = 15.2`, 4 `trống con` + 1 huge center `trống cái`!)
 */
export function ceremonyRoster(): CeremonySpec[] {
  const specs: CeremonySpec[] = [];
  let idx = 0;

  // 1. Flag bearer (front center) + 2 empty-handed escorts flanking left & right
  specs.push({
    id: "ceremony-flag",
    role: "flag",
    homeX: 0,
    homeZ: 11.2,
    homeYaw: CEREMONY_YAW,
    look: ceremonyLook(idx++, false),
  });
  for (const [k, x] of [-1.9, 1.9].entries()) {
    specs.push({
      id: `ceremony-escort-${k}`,
      role: "escort",
      homeX: x,
      homeZ: 11.9,
      homeYaw: CEREMONY_YAW,
      look: ceremonyLook(idx++, k === 1),
    });
  }

  // 2. Five trumpeters in the front band row (`kèn đứng trên`, staggered 1.0m against the drummers)
  const trumpetXs = [-4.5, -2.5, -0.5, 1.5, 3.5];
  trumpetXs.forEach((x, k) => {
    specs.push({
      id: `ceremony-trumpet-${k}`,
      role: "trumpet",
      homeX: x,
      homeZ: 13.6,
      homeYaw: CEREMONY_YAW,
      look: ceremonyLook(idx++, k % 2 === 0),
    });
  });

  // 3. Five drummers in the back band row (`trống đứng sau`), with 1 huge tilted bass drum (`trống cái`) in center!
  const drumXs = [-3.5, -1.5, 0.5, 2.5, 4.5];
  drumXs.forEach((x, k) => {
    specs.push({
      id: `ceremony-drum-${k}`,
      role: "drum",
      bigDrum: k === 2,
      homeX: x,
      homeZ: 15.2,
      homeYaw: CEREMONY_YAW,
      look: ceremonyLook(idx++, k % 2 === 1),
    });
  });

  return specs;
}

export function spawnCeremonyCrew(world: World): CeremonyMember[] {
  return ceremonyRoster().map((spec, i) => {
    const doll = createRagdoll(
      world,
      100 + i,
      v3(spec.homeX, 0.04, spec.homeZ),
      spec.homeYaw,
      { ceremony: spec.id },
      { scale: SCHOOL_DOLL_SCALE, lightweight: true },
    );
    const pilot = createPilot(spec.homeYaw);
    pilot.input = idleInput(spec.homeYaw);
    return {
      ...spec,
      x: spec.homeX,
      y: 0,
      z: spec.homeZ,
      yaw: spec.homeYaw,
      doll,
      pilot,
      sleeping: false,
      settledFor: 0,
      cachedBodies: packBodies(doll.bodies),
      lastCheckAt: 0,
      lastDist: 0,
      detourDir: i % 2 === 0 ? 1 : -1,
      detourUntil: 0,
    };
  });
}

export function removeCeremonyCrew(world: World, crew: CeremonyMember[]) {
  for (const m of crew) removeRagdoll(world, m.doll);
}

/** Returns true if any player is currently holding any limb/torso body of this ceremonial NPC. */
export function isCeremonyGrabbed(member: CeremonyMember, playerPilots: readonly Pilot[]): boolean {
  for (const pilot of playerPilots) {
    for (const side of ["L", "R"] as const) {
      const body = pilot.grips[side]?.body;
      if (body && member.doll.bodies.some((b) => b.handle === body.handle)) return true;
    }
  }
  return false;
}

function wakeMember(member: CeremonyMember) {
  if (!member.sleeping) return;
  for (const b of member.doll.bodies) b.wakeUp();
  member.sleeping = false;
  member.settledFor = 0;
}

function sleepMember(member: CeremonyMember) {
  member.cachedBodies = packBodies(member.doll.bodies);
  for (const b of member.doll.bodies) {
    b.setLinvel(v3(), false);
    b.setAngvel(v3(), false);
    b.sleep();
  }
  member.sleeping = true;
}

/**
 * Drives one physical ceremonial NPC. Returns `true` when the ragdoll is awake and should be
 * actively steered this tick, or `false` when settled in Rapier sleep (0ms CPU while idle!).
 */
export function driveCeremonyMember(
  member: CeremonyMember,
  playerPilots: readonly Pilot[],
  people: readonly { x: number; z: number }[],
  space: Campus,
  dt: number,
  elapsed: number,
): boolean {
  const pelvisBody = member.doll.part("pelvis");
  const pelvis = pelvisBody.translation();
  const dx = member.homeX - pelvis.x;
  const dz = member.homeZ - pelvis.z;
  const dist = Math.hypot(dx, dz);

  let playerNear = false;
  for (const p of people) {
    const px = p.x - pelvis.x;
    const pz = p.z - pelvis.z;
    if (px * px + pz * pz < WAKE_RADIUS_SQ) {
      playerNear = true;
      break;
    }
  }
  const grabbed = isCeremonyGrabbed(member, playerPilots);

  if (member.sleeping) {
    // Wake immediately on proximity, grab, displacement, or any external physics impulse!
    if (playerNear || grabbed || dist > 0.35 || !pelvisBody.isSleeping()) {
      wakeMember(member);
    } else {
      return false;
    }
  }

  const chest = member.doll.part("chest").translation();
  const shinL = member.doll.part("shinL").translation().y;
  const shinR = member.doll.part("shinR").translation().y;
  member.x = pelvis.x;
  member.y = Math.max(0, Math.min(shinL, shinR) - 0.15 * member.doll.scale);
  member.z = pelvis.z;

  const upright = chest.y - pelvis.y > 0.14 * member.doll.scale;

  if (grabbed) {
    member.pilot.pose = undefined;
    member.pilot.speedScale = 0;
    member.pilot.input = idleInput(member.pilot.facing);
    member.settledFor = 0;
    member.lastCheckAt = elapsed;
    member.lastDist = dist;
    member.detourUntil = 0;
    return true;
  }

  if (dist > 0.42) {
    member.pilot.pose = undefined;
    member.pilot.speedScale = dist > 2.5 ? 1.05 : 0.95;
    member.settledFor = 0;
    const directYaw = Math.atan2(dx, dz);

    if (member.lastDist < 0.42 || dist > member.lastDist + 0.5) {
      member.lastCheckAt = elapsed;
      member.lastDist = dist;
      member.detourUntil = 0;
    }

    const detouring = elapsed < member.detourUntil;
    if (!detouring && elapsed - member.lastCheckAt >= 0.85) {
      if (member.lastDist - dist < 0.25 && upright) {
        const leftYaw = directYaw + 1.12;
        const rightYaw = directYaw - 1.12;
        const probeR = 1.15;
        const leftClear =
          space.floorAt(pelvis.x + Math.sin(leftYaw) * probeR, pelvis.z + Math.cos(leftYaw) * probeR, member.y) !==
          null;
        const rightClear =
          space.floorAt(pelvis.x + Math.sin(rightYaw) * probeR, pelvis.z + Math.cos(rightYaw) * probeR, member.y) !==
          null;
        if (leftClear && !rightClear) member.detourDir = 1;
        else if (rightClear && !leftClear) member.detourDir = -1;
        else member.detourDir = -member.detourDir;
        member.detourUntil = elapsed + 0.95;
      }
      member.lastCheckAt = elapsed;
      member.lastDist = dist;
    }

    const yaw = elapsed < member.detourUntil ? directYaw + member.detourDir * 1.08 : directYaw;
    const jump = elapsed < member.detourUntil && upright && Math.sin(elapsed * 5.2 + member.homeX) > 0.9;
    member.yaw = yaw;
    member.pilot.input = {
      mx: 0,
      mz: 1,
      yaw,
      pitch: -0.06,
      jump,
      sprint: dist > 2.2,
      crouch: false,
      left: false,
      right: false,
    };
    return true;
  }

  // Home in formation: smoothly turn back to face the courtyard (`homeYaw`) & hold ceremonial pose when upright.
  const yawErr = wrapAngle(member.homeYaw - member.pilot.facing);
  const turnStep = Math.max(-dt * 4.5, Math.min(dt * 4.5, yawErr));
  member.pilot.facing = wrapAngle(member.pilot.facing + turnStep);
  member.yaw = member.pilot.facing;
  member.pilot.speedScale = 0.85;
  member.pilot.input = idleInput(member.homeYaw);
  member.lastCheckAt = elapsed;
  member.lastDist = dist;
  member.detourUntil = 0;

  if (upright && member.pilot.grounded) {
    member.pilot.pose =
      member.role === "flag"
        ? { kind: "ceremony-flag" }
        : member.role === "drum"
          ? { kind: "ceremony-drum" }
          : member.role === "trumpet"
            ? { kind: "ceremony-trumpet" }
            : { kind: "ceremony-escort" };

    const vel = pelvisBody.linvel();
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    if (!playerNear && dist < 0.35 && Math.abs(yawErr) < 0.14 && speed < 0.18) {
      member.settledFor += dt;
      if (member.settledFor >= SETTLE_TIME) {
        sleepMember(member);
        return false;
      }
    } else {
      member.settledFor = 0;
    }
  } else {
    member.settledFor = 0;
    member.pilot.pose = undefined;
  }
  return true;
}
