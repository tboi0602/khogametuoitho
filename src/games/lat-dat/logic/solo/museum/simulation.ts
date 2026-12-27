import { qYaw, v3 } from "../../math";
import type { Ragdoll } from "../../ragdoll/body";
import { steer } from "../../ragdoll/control";
import { idleInput } from "../../ragdoll/pilot";
import { computeSitFrame, seatApproachPoint, SIT_DOWN_TIME, STAND_UP_TIME } from "../../ragdoll/sit-pose";
import { packBodies } from "../../snapshot";
import type { Fighter, Round } from "../round";
import {
  artworkInReach,
  closestVisitorNavNode,
  extendVisitorRoute,
  flatDist,
  inArtworkReach,
  inDanceFloor,
  inExitZone,
  insideJail,
  museumForwardPath,
  museumNavGraph,
  nearGetawayTruck,
  nearJailDoor,
  nearWcStallDoor,
  nextMuseumWaypoint,
  PICKPOCKET_RANGE,
  PICKPOCKET_TIME,
  sameFloor,
  seatInReach,
  type MuseumArtworkPlacement,
  type Point3,
} from "../maps/museum";
import { computeSimilarity, dominantPaintColor } from "./artworks";
import { packVisitorBodies, stepVisitorMotion } from "./npc-motion";
import type { ActiveCarry, MuseumActorRole, MuseumArtworkState, MuseumNpc, MuseumState } from "./state";

/** Shared walking pace scale used 1:1 by BOTH strolling Thieves and Visitor NPCs! */
const GALLERY_WALK_SCALE = 0.84;
const PANIC_RUN_SCALE = 1.24;
const PANIC_DURATION = 14;
const COP_PACE_SCALE = 0.98;
const COP_CARRY_PACE = 0.96;
const COP_CARRY_SPRINT = 1.08;
const PAINT_STAIN_DURATION = 24;
const ARTIFACT_ALERT_DURATION = 14;
const TAKEOFF_DURATION = 0.95;
const BAG_DURATION = 0.9;
const HANG_DURATION = 0.95;
const ARTIFACT_GRAB_DURATION = 1.35;
const TRUCK_LOAD_DURATION = 1.45;
const TRUCK_DRIVE_DURATION = 2.65;
const PANIC_HEIST_SPEEDUP = 0.58;
const KEY_RESPAWN_DELAY = 14;
const WRONG_ARREST_STUN = 3.0;
const RAM_RESCUE_STUN = 2.6;
const SCOOP_DURATION = 0.36;
const MAX_PRINTS = 48;

function syncNpcBody(npc: MuseumNpc) {
  if (!npc.body) return;
  npc.body.setNextKinematicTranslation(v3(npc.x, npc.y + (npc.sitPhase !== "idle" ? 0.94 : 0.85), npc.z));
}

function posOf(doll: Ragdoll): Point3 {
  return doll.part("pelvis").translation();
}

function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function resetHeist(st: MuseumActorRole) {
  st.heistStage = "idle";
  st.heistArt = -1;
  st.photoOpen = -1;
  st.painting = -1;
  st.artifactOpen = -1;
  st.pendingPixels = "";
  st.pendingSimilarity = 0;
}

/** Update kinematic Rapier door bodies for Prison Gate, 3 WC Stall Doors, South Exit Doors & Getaway Truck! */
function stepDoors(m: MuseumState, dt: number) {
  const targetJail = m.jailDoorOpen ? Math.PI * 0.52 : 0;
  m.jailDoorAngle += (targetJail - m.jailDoorAngle) * Math.min(1, dt * 7);
  const jHalf = 1.15;
  const jHingeX = m.spec.jail.barsX;
  const jHingeZ = m.spec.jail.corridorZ - jHalf;
  m.jailDoorBody.setNextKinematicTranslation(
    v3(jHingeX + Math.sin(m.jailDoorAngle) * jHalf, 1.75, jHingeZ + Math.cos(m.jailDoorAngle) * jHalf),
  );
  m.jailDoorBody.setNextKinematicRotation(qYaw(m.jailDoorAngle));

  // Each of the 3 spacious WC private stalls has its own swinging door opening outward into the WC hall!
  for (let i = 0; i < m.spec.wc.stalls.length; i++) {
    const st = m.spec.wc.stalls[i];
    const target = m.wcStallOpen[i] ? Math.PI * 0.52 : 0;
    m.wcStallAngles[i] += (target - m.wcStallAngles[i]) * Math.min(1, dt * 7.5);
    const ang = m.wcStallAngles[i];
    const half = st.doorHalfW;
    m.wcStallBodies[i].setNextKinematicTranslation(
      v3(st.hingeAt.x - Math.sin(ang) * half, 1.32, st.hingeAt.z + Math.cos(ang) * half),
    );
    m.wcStallBodies[i].setNextKinematicRotation(qYaw(-ang));
  }

  // South Exit Double Doors collider seals doorway while locked, opens cleanly so players run out to Getaway Truck!
  m.exitDoorBody.setNextKinematicTranslation(v3(0, m.exitOpen ? -6 : 1.85, m.spec.halfD + 0.12));
  m.truckBody.setNextKinematicTranslation(v3(m.truckX, 1.6, m.spec.truck.z));
}

function roleOf(m: MuseumState, id: string): MuseumActorRole {
  return m.roles.get(id)!;
}

function swappedCount(m: MuseumState) {
  return m.artworks.reduce((sum, a) => sum + (a.stolen ? 1 : 0), 0);
}

function announce(m: MuseumState, seconds: number, text: string, alert = false) {
  m.event = { text, time: seconds, alert };
}

function dollById(r: Round, m: MuseumState, id: string): Ragdoll | null {
  const f = r.fighters.find((item) => item.person.id === id && !item.out);
  if (f) return f.doll;
  const npc = m.npcs.find((n) => n.id === id);
  return npc?.doll ?? null;
}

function carryForOfficer(m: MuseumState, officerId: string): ActiveCarry | undefined {
  return m.carries.find((c) => c.officerId === officerId);
}

function carryForThief(m: MuseumState, thiefId: string): ActiveCarry | undefined {
  return m.carries.find((c) => c.thiefId === thiefId);
}

/** Find a key-holding Police officer (human or AI) within PICKPOCKET_RANGE on the same floor. */
function findKeyOfficerNear(r: Round, m: MuseumState, p: Point3, excludeId: string) {
  for (const cop of r.fighters) {
    if (cop.person.id === excludeId || cop.out) continue;
    const copRole = roleOf(m, cop.person.id);
    if (copRole.role !== "police" || !copRole.hasKey) continue;
    const cp = posOf(cop.doll);
    if (sameFloor(p.y, cp.y) && flatDist(p, cp) <= PICKPOCKET_RANGE) {
      return { kind: "fighter" as const, role: copRole };
    }
  }
  for (const npc of m.npcs) {
    if (npc.kind !== "officer" || !npc.hasKey || !npc.doll) continue;
    const np = posOf(npc.doll);
    if (sameFloor(p.y, np.y) && flatDist(p, np) <= PICKPOCKET_RANGE) {
      return { kind: "npc" as const, npc };
    }
  }
  return null;
}

/**
 * Police grabs & scoops the Thief overhead (both arms raised high to the sky!).
 * The Thief lies helpless overhead and CANNOT break free alone — Police must walk them all the way
 * to the Separate Security Detention Room to lock them up, UNLESS a teammate rams the Police!
 */
function startCarry(r: Round, m: MuseumState, thief: Fighter, officerId: string) {
  const st = roleOf(m, thief.person.id);
  if (st.role !== "thief" || st.jailed || thief.health.immuneUntil > r.seconds) return false;
  if (m.escapePhase === "driving" && m.escapeBy === thief.person.id) return false;
  if (carryForThief(m, thief.person.id) || carryForOfficer(m, officerId)) return false;

  if (m.escapePhase === "loading" && m.escapeBy === thief.person.id) {
    m.escapePhase = "none";
    m.escapeBy = "";
  }
  st.admiring = -1;
  st.seatId = -1;
  st.seatPhase = "idle";
  st.dancing = false;
  resetHeist(st);
  st.hasKey = false;
  st.pickpocketProgress = 0;
  m.carries.push({
    officerId,
    thiefId: thief.person.id,
    startedAt: r.seconds,
  });
  announce(m, r.seconds, "Tầng 1 · Trại Giam Tây Nam", true);
  return true;
}

/**
 * Police gently releases/drops the carried Thief onto the floor right where they stand (e.g., inside the open cell!).
 * Police must then step out & close the Prison Cell Gate (`E`) to lock them behind bars!
 */
function dropCarriedThief(r: Round, m: MuseumState, carry: ActiveCarry, forwardDrop = true) {
  const thief = r.fighters.find((f) => f.person.id === carry.thiefId && !f.out);
  const officerDoll = dollById(r, m, carry.officerId);
  const officerFighter = r.fighters.find((f) => f.person.id === carry.officerId);
  const officerNpc = m.npcs.find((n) => n.id === carry.officerId);
  if (officerFighter) officerFighter.pilot.pose = undefined;
  if (officerNpc?.pilot) officerNpc.pilot.pose = undefined;
  if (!thief) return;

  thief.pilot.pose = undefined;
  thief.health.immuneUntil = r.seconds + 1.1;
  if (officerDoll && forwardDrop) {
    const op = posOf(officerDoll);
    const tp = posOf(thief.doll);
    const copYaw = officerFighter?.pilot.facing ?? officerNpc?.pilot?.facing ?? officerNpc?.yaw ?? 0;
    const tx = op.x + Math.sin(copYaw) * 0.9;
    const tz = op.z + Math.cos(copYaw) * 0.9;
    const dx = tx - tp.x;
    const dy = op.y - tp.y;
    const dz = tz - tp.z;
    for (const body of thief.doll.bodies) {
      const bp = body.translation();
      body.setTranslation(v3(bp.x + dx, bp.y + dy, bp.z + dz), true);
      body.setLinvel(v3(0, -0.5, 0), true);
    }
  } else {
    for (const body of thief.doll.bodies) {
      body.setLinvel(v3(0, -1.0, 0), true);
    }
  }
}

/** Teammate rams the carrying Police officer -> Police gets knocked back & stunned, dropping the Thief free! */
function dropCarriedByRam(r: Round, m: MuseumState, carry: ActiveCarry, rescuer: Fighter) {
  const officerDoll = dollById(r, m, carry.officerId);
  const thief = r.fighters.find((f) => f.person.id === carry.thiefId && !f.out);
  const officerFighter = r.fighters.find((f) => f.person.id === carry.officerId);
  const officerNpc = m.npcs.find((n) => n.id === carry.officerId);

  if (officerFighter) {
    officerFighter.health.stunnedUntil = r.seconds + RAM_RESCUE_STUN;
    officerFighter.pilot.pose = undefined;
  }
  if (officerNpc) {
    officerNpc.stunnedUntil = r.seconds + RAM_RESCUE_STUN;
    if (officerNpc.pilot) officerNpc.pilot.pose = undefined;
  }

  // Knockback shove on the stunned Police officer!
  if (officerDoll) {
    const op = posOf(officerDoll);
    const rp = posOf(rescuer.doll);
    const dx = op.x - rp.x;
    const dz = op.z - rp.z;
    const d = Math.hypot(dx, dz) || 1;
    const push = v3((dx / d) * 6.5, 2.2, (dz / d) * 6.5);
    for (const body of officerDoll.bodies) {
      body.applyImpulse(v3(push.x * body.mass(), push.y * body.mass(), push.z * body.mass()), true);
    }
  }

  if (thief) {
    thief.pilot.pose = undefined;
    thief.health.immuneUntil = r.seconds + 2.4;
    const tp = posOf(thief.doll);
    // Drop the rescued Thief gently beside the officer on the floor
    for (const body of thief.doll.bodies) {
      body.setLinvel(v3(0, -1.2, 0), true);
    }
    r.hits.push({
      key: ++r.hitId,
      time: r.seconds,
      target: carry.officerId,
      amount: 0,
      kick: 6,
      point: { x: tp.x, y: tp.y, z: tp.z },
    });
    announce(m, r.seconds, tp.y >= 3.2 ? "Tầng 2" : "Tầng 1", true);
  }
}

/** Check if an officer's UV lamp detects a suspicious target on the same floor. */
function uvSees(origin: Point3, yaw: number, target: Point3, maxRange: number, halfAngle = 0.72) {
  if (!sameFloor(origin.y, target.y)) return false;
  const d = flatDist(origin, target);
  if (d > maxRange) return false;
  const toTarget = Math.atan2(target.x - origin.x, target.z - origin.z);
  return Math.abs(angleDiff(yaw, toTarget)) <= halfAngle;
}

/** Scan paintings within a Police officer's active UV beam to reveal forgeries (artifacts simply disappear!). */
function runUvScan(r: Round, m: MuseumState, origin: Point3, yaw: number) {
  for (const art of m.spec.artworks) {
    if (art.kind !== "painting") continue;
    const state = m.artworks[art.id];
    if (!state.stolen || state.detected) continue;
    const detectRange = 4.2 + ((100 - state.similarity) / 100) * 3.8;
    if (uvSees(origin, yaw, { x: art.at[0], y: art.viewAt[1] + 0.65, z: art.at[2] }, detectRange, 0.78)) {
      state.detected = true;
      announce(m, r.seconds, art.room, true);
    }
  }
}

/** Find a suspicious Thief on the same floor that an AI Police officer can legitimately recognize. */
function spotSuspiciousThief(r: Round, m: MuseumState, origin: Point3, yaw: number, uvOn: boolean): Fighter | null {
  let best: Fighter | null = null;
  let bestD = Infinity;
  for (const f of r.fighters) {
    if (f.out || f.person.away) continue;
    const st = roleOf(m, f.person.id);
    if (st.role !== "thief" || st.jailed || f.health.immuneUntil > r.seconds) continue;
    if (carryForThief(m, f.person.id)) continue;
    const p = posOf(f.doll);
    if (!sameFloor(origin.y, p.y)) continue;
    const d = flatDist(origin, p);
    if (d > 11) continue;
    const caughtPainting = (st.painting >= 0 || st.artifactOpen >= 0 || st.heistStage === "artifact-grab") && d < 8.5;
    // During Museum Panic Alarm, EVERY visitor is sprinting in chaos -> Thieves can sprint right alongside them undetected!
    const caughtSprinting = m.panicUntil <= r.seconds && f.pilot.input.sprint && (f.pilot.input.mx !== 0 || f.pilot.input.mz !== 0) && d < 9;
    const caughtJumping = f.pilot.input.jump && d < 8;
    const caughtUvStain = uvOn && st.paintStainUntil > r.seconds && uvSees(origin, yaw, p, 6.2, 0.75);
    const caughtExitDash = m.exitOpen && inExitZone(p, m.spec) && d < 10;
    if ((caughtPainting || caughtSprinting || caughtJumping || caughtUvStain || caughtExitDash) && d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** Smart Police patrol & jail-escort AI used by `dummy-1` (local play) or disconnected human officers. */
function drivePoliceFighter(r: Round, m: MuseumState, f: Fighter, carrying: ActiveCarry | undefined) {
  const st = roleOf(m, f.person.id);
  const p = posOf(f.doll);

  // If AI Police just dropped a prisoner inside the cell, step out to the vestibule and lock the cell gate!
  if (st.aiLockingCell) {
    if (p.x > m.spec.jail.barsX + 0.9) {
      m.jailDoorOpen = false;
      st.aiLockingCell = false;
      f.pilot.input = idleInput(Math.PI / 2);
      return;
    }
    const exitPt: Point3 = { x: m.spec.jail.barsX + 1.5, y: 0, z: m.spec.jail.corridorZ };
    const yaw = Math.atan2(exitPt.x - p.x, exitPt.z - p.z);
    f.pilot.input = { ...idleInput(yaw), mz: 1 };
    return;
  }

  // If carrying a captured Thief overhead: open cell gate -> walk INSIDE cell -> drop Thief -> step out & lock!
  if (carrying) {
    st.uvOn = false;
    if (nearJailDoor(p, m.spec) && !m.jailDoorOpen) {
      m.jailDoorOpen = true;
    }
    const target: Point3 = m.jailDoorOpen
      ? { x: m.spec.jail.inside[0] + 0.8, y: 0, z: m.spec.jail.corridorZ }
      : m.spec.jail.door;
    const stepDest = nextMuseumWaypoint(p, target, m.spec);
    const yaw = Math.atan2(stepDest.x - p.x, stepDest.z - p.z);
    f.pilot.input = { ...idleInput(yaw), mz: 1, sprint: true };
    if (m.jailDoorOpen && p.x < m.spec.jail.barsX - 1.1) {
      const idx = m.carries.indexOf(carrying);
      if (idx >= 0) m.carries.splice(idx, 1);
      dropCarriedThief(r, m, carrying, true);
      st.aiLockingCell = true;
    }
    return;
  }

  const patrolCycle = Math.floor(r.seconds / 5) % 2 === 0;
  st.uvOn = patrolCycle || m.artworks.some((a) => a.detected);

  const suspect = spotSuspiciousThief(r, m, p, f.pilot.facing, st.uvOn);
  const waypointArt = m.spec.artworks[Math.floor(r.seconds / 9) % m.spec.artworks.length];
  const goal: Point3 = suspect
    ? posOf(suspect.doll)
    : m.exitOpen && Math.floor(r.seconds / 8) % 2 === 0
      ? { x: 0, y: 0, z: m.spec.halfD - 3.2 }
      : { x: waypointArt.viewAt[0], y: waypointArt.viewAt[1], z: waypointArt.viewAt[2] };

  const stepDest = nextMuseumWaypoint(p, goal, m.spec);
  const d = flatDist(p, stepDest);
  const yaw = Math.atan2(stepDest.x - p.x, stepDest.z - p.z);
  f.pilot.input = {
    ...idleInput(yaw),
    mz: d > 0.9 ? 1 : 0,
    sprint: !!suspect && d > 1.8,
  };
  if (r.phase === "fight" && suspect && sameFloor(p.y, posOf(suspect.doll).y) && flatDist(p, posOf(suspect.doll)) < 2.2) {
    startCarry(r, m, suspect, f.person.id);
  }
}

export function prepareMuseum(r: Round, m: MuseumState, f: Fighter) {
  const st = roleOf(m, f.person.id);

  // 1. Captured Thief being carried overhead by Police — lies still & helpless until rescued or jailed!
  const carried = carryForThief(m, f.person.id);
  if (carried) {
    const officerDoll = dollById(r, m, carried.officerId);
    const officerFighter = r.fighters.find((x) => x.person.id === carried.officerId);
    const officerNpc = m.npcs.find((n) => n.id === carried.officerId);
    const copYaw = officerFighter?.pilot.facing ?? officerNpc?.pilot?.facing ?? officerNpc?.yaw ?? f.pilot.facing;
    f.pilot.facing = copYaw;
    f.pilot.speedScale = 0;
    f.pilot.input = idleInput(copYaw);
    f.pilot.pose = officerDoll
      ? { kind: "caught-carry", officer: officerDoll, scooping: r.seconds - carried.startedAt < SCOOP_DURATION }
      : undefined;
    return;
  }

  // 2. Police officer (human or AI) carrying a captured Thief overhead — strong enough to sprint cleanly to jail!
  const carrying = carryForOfficer(m, f.person.id);
  if (carrying) {
    const thiefDoll = dollById(r, m, carrying.thiefId);
    const scooping = r.seconds - carrying.startedAt < SCOOP_DURATION;
    if (f.person.id === "dummy-1" || f.person.away) {
      drivePoliceFighter(r, m, f, carrying);
    } else if (scooping) {
      f.pilot.input = idleInput(f.pilot.facing);
    }
    f.pilot.speedScale = scooping ? 0 : f.pilot.input.sprint ? COP_CARRY_SPRINT : COP_CARRY_PACE;
    f.pilot.pose = thiefDoll
      ? scooping
        ? { kind: "arrest-scoop", target: thiefDoll }
        : { kind: "arrest-carry", target: thiefDoll }
      : undefined;
    return;
  }

  f.pilot.pose = undefined;

  // Interactive Sitting (smooth sit-down -> hold -> stand-up animations, ZERO teleport!) & Tầng 2 Disco Dancing!
  const moving = f.pilot.input.mx !== 0 || f.pilot.input.mz !== 0 || f.pilot.input.jump;
  if (st.seatId >= 0) {
    const seat = m.spec.seats[st.seatId];
    if (!seat) {
      st.seatId = -1;
      st.seatPhase = "idle";
    } else {
      if (st.seatPhase === "idle") {
        st.seatPhase = "down";
        st.seatPhaseAt = r.seconds;
      }
      if (st.seatPhase === "down") {
        const prog = Math.max(0, Math.min(1, (r.seconds - st.seatPhaseAt) / SIT_DOWN_TIME));
        if (moving) {
          st.seatPhase = "up";
          st.seatFrom = seatApproachPoint(seat.at, seat.yaw);
          st.seatFromYaw = seat.yaw;
          st.seatPhaseAt = r.seconds - (1 - prog) * STAND_UP_TIME;
        } else if (prog >= 1) {
          st.seatPhase = "hold";
        }
      } else if (st.seatPhase === "hold") {
        if (moving) {
          st.seatPhase = "up";
          st.seatFrom = seatApproachPoint(seat.at, seat.yaw);
          st.seatFromYaw = seat.yaw;
          st.seatPhaseAt = r.seconds;
        }
      } else if (st.seatPhase === "up") {
        const prog = (r.seconds - st.seatPhaseAt) / STAND_UP_TIME;
        if (prog >= 1) {
          st.seatId = -1;
          st.seatPhase = "idle";
        }
      }
      if (st.seatId >= 0 && st.seatPhase !== "idle") {
        const dur = st.seatPhase === "down" ? SIT_DOWN_TIME : STAND_UP_TIME;
        const progress = st.seatPhase === "hold" ? 1 : Math.max(0, Math.min(1, (r.seconds - st.seatPhaseAt) / dur));
        f.pilot.speedScale = 0;
        f.pilot.input = idleInput(seat.yaw);
        f.pilot.pose = {
          kind: "sit",
          at: seat.at,
          yaw: seat.yaw,
          phase: st.seatPhase,
          progress,
          from: st.seatFrom,
          fromYaw: st.seatFromYaw,
        };
        return;
      }
    }
  }
  if (st.dancing) {
    const p = posOf(f.doll);
    if (moving || !inDanceFloor(p, m.spec)) {
      st.dancing = false;
    } else {
      f.pilot.speedScale = 0;
      f.pilot.input = idleInput(f.pilot.facing);
      f.pilot.pose = { kind: "dance" };
      return;
    }
  }

  if (st.role === "police") {
    f.pilot.speedScale = COP_PACE_SCALE;
    if (f.person.id === "dummy-1" || f.person.away) drivePoliceFighter(r, m, f, undefined);
    if (st.uvOn) f.pilot.pose = { kind: "uv-hold" };
    return;
  }

  // Thief actively loading loot onto the outdoor Getaway Truck or riding away inside it!
  if (m.escapePhase === "loading" && m.escapeBy === f.person.id) {
    if (moving || !nearGetawayTruck(posOf(f.doll), m.spec)) {
      m.escapePhase = "none";
      m.escapeBy = "";
    } else {
      const faceTruck = 0; // face +Z straight into the open cargo ramp of the parked truck!
      const prog = Math.min(1, Math.max(0, (r.seconds - m.escapeAt) / TRUCK_LOAD_DURATION));
      f.pilot.facing = faceTruck;
      f.pilot.speedScale = 0;
      f.pilot.input = idleInput(faceTruck);
      f.pilot.pose = { kind: "heist-hang", progress: prog };
      return;
    }
  }
  if (m.escapePhase === "driving" && m.escapeBy === f.person.id) {
    f.pilot.speedScale = 0;
    f.pilot.input = idleInput(Math.PI / 2);
    return;
  }

  // Full painting & 3D artifact heist animations: photo -> draw -> takeoff -> bag -> hang, or artifact-lock -> artifact-grab!
  if (st.heistStage !== "idle" && st.heistArt >= 0) {
    const art = m.spec.artworks[st.heistArt];
    const inModal = st.heistStage === "photo" || st.heistStage === "draw" || st.heistStage === "artifact-lock";
    if (!inModal && moving) {
      resetHeist(st);
    } else if (art) {
      const p = posOf(f.doll);
      const faceYaw = Math.atan2(art.at[0] - p.x, art.at[2] - p.z);
      f.pilot.facing = faceYaw;
      f.pilot.speedScale = 0;
      f.pilot.input = idleInput(faceYaw);
      const elapsed = Math.max(0, r.seconds - st.heistStageAt);
      const mult = m.panicUntil > r.seconds ? PANIC_HEIST_SPEEDUP : 1;
      if (st.heistStage === "photo") {
        f.pilot.pose = { kind: "heist-photo", progress: 0.35 };
      } else if (st.heistStage === "draw") {
        f.pilot.pose = { kind: "heist-draw" };
      } else if (st.heistStage === "artifact-lock") {
        f.pilot.pose = { kind: "heist-lock" };
      } else if (st.heistStage === "artifact-grab") {
        f.pilot.pose = { kind: "heist-bag", progress: Math.min(1, elapsed / (ARTIFACT_GRAB_DURATION * mult)) };
      } else if (st.heistStage === "takeoff") {
        f.pilot.pose = { kind: "heist-takeoff", progress: Math.min(1, elapsed / (TAKEOFF_DURATION * mult)) };
      } else if (st.heistStage === "bag") {
        f.pilot.pose = { kind: "heist-bag", progress: Math.min(1, elapsed / (BAG_DURATION * mult)) };
      } else if (st.heistStage === "hang") {
        f.pilot.pose = { kind: "heist-hang", progress: Math.min(1, elapsed / (HANG_DURATION * mult)) };
      }
      return;
    }
  }

  // Moving or stealing the admired artifact cancels the chin-thinking admire pose automatically.
  if (st.admiring >= 0) {
    const art = m.spec.artworks[st.admiring];
    if (moving || (art.kind === "artifact" && m.artworks[st.admiring].stolen)) {
      st.admiring = -1;
    } else {
      const p = posOf(f.doll);
      const faceYaw = Math.atan2(art.at[0] - p.x, art.at[2] - p.z);
      f.pilot.facing = faceYaw;
      f.pilot.speedScale = GALLERY_WALK_SCALE;
      f.pilot.input = { ...idleInput(faceYaw), pitch: 0.68 };
      f.pilot.pose = { kind: "admire" };
      return;
    }
  }

  // Calm walk speed matches Visitor NPCs 1:1 through the exact same ragdoll physics; Shift sprints briskly!
  f.pilot.speedScale = f.pilot.input.sprint ? 1.0 : GALLERY_WALK_SCALE;
}

/**
 * Top up a Visitor NPC's continuous forward route so they ALWAYS have >= 4 upcoming nav nodes
 * across distant rooms & BOTH floors (ZERO pausing to pathfind, ZERO abrupt 180° U-turns!).
 */
function ensureVisitorRoute(m: MuseumState, npc: MuseumNpc, preferredTargetNode?: number) {
  const graph = museumNavGraph(m.spec);
  if (npc.route.length === 0) {
    const start = closestVisitorNavNode({ x: npc.x, y: npc.y, z: npc.z }, m.spec);
    const leg = extendVisitorRoute(start, npc.prevNode, m.spec, m.random, preferredTargetNode);
    npc.route = leg.length > 0 ? leg : [start];
    if (npc.prevNode < 0) npc.prevNode = start;
    return;
  }
  while (npc.route.length < 4) {
    const tail = npc.route[npc.route.length - 1];
    const tailPrev = npc.route.length >= 2 ? npc.route[npc.route.length - 2] : npc.prevNode;
    const leg = extendVisitorRoute(tail, tailPrev, m.spec, m.random, preferredTargetNode);
    preferredTargetNode = undefined;
    if (leg.length === 0) break;
    for (const idx of leg) {
      if (idx >= 0 && idx < graph.nodes.length) npc.route.push(idx);
    }
  }
}

/** Smoothly transition a Visitor NPC back into continuous museum-wide forward touring! */
function resumeVisitorTour(m: MuseumState, npc: MuseumNpc) {
  npc.activity = "tour";
  npc.targetSeat = -1;
  npc.wcStage = "none";
  npc.state = "walk";
  npc.sitPhase = "idle";
  npc.sitElapsed = 0;
  npc.nodesUntilStop = 5 + Math.floor(m.random() * 6);
  ensureVisitorRoute(m, npc);
}

/**
 * Trigger museum-wide Panic Alarm when Police wrongly arrests an innocent Visitor NPC!
 * Every visitor interrupts what they're doing and sprints chaotically across both floors,
 * letting Thieves blend right into the sprinting crowd & swap paintings faster!
 */
function triggerMuseumPanic(r: Round, m: MuseumState) {
  m.panicUntil = r.seconds + PANIC_DURATION;
  announce(m, r.seconds, "Bắt nhầm khách! Cả bảo tàng hoảng loạn!", true);
  for (const npc of m.npcs) {
    if (npc.kind !== "visitor") continue;
    const seat = npc.targetSeat >= 0 ? m.spec.seats[npc.targetSeat] : undefined;
    if (npc.sitPhase === "down" || npc.sitPhase === "hold") {
      if (seat) {
        if (seat.kind === "toilet" && seat.id >= 0 && seat.id < m.wcStallOpen.length) {
          m.wcStallOpen[seat.id] = true;
          npc.wcStage = "exit";
        }
        npc.sitPhase = "up";
        npc.sitElapsed = 0;
        npc.sitFrom = seatApproachPoint(seat.at, seat.yaw);
        npc.sitFromYaw = seat.yaw;
      } else {
        npc.route = [];
        resumeVisitorTour(m, npc);
      }
      continue;
    }
    if (npc.sitPhase === "up") continue;
    if (npc.wcStage === "enter" && seat?.kind === "toilet" && seat.id < m.wcStallOpen.length) {
      m.wcStallOpen[seat.id] = true;
      npc.wcStage = "exit";
      continue;
    }
    npc.route = [];
    npc.prevNode = -1;
    resumeVisitorTour(m, npc);
  }
}

/**
 * Occasionally pick an organic museum interaction along a forward path:
 * - Private WC Stalls (open door -> enter -> close door -> sit on toilet -> stand up -> open & exit!)
 * - Velvet Benches, 6 Royal Dining Chairs, and 2 T2 Cafe Chairs (smooth sit-down & stand-up)
 * - Large Tầng 2 Disco Dance Floor
 * - Paintings & 3D Artifacts (chin-thinking admire pose)
 */
function maybePickTourActivity(m: MuseumState, npc: MuseumNpc) {
  const p: Point3 = { x: npc.x, y: npc.y, z: npc.z };
  const roll = m.random();
  const curNode = npc.prevNode >= 0 ? npc.prevNode : closestVisitorNavNode(p, m.spec);
  const graph = museumNavGraph(m.spec);

  // ~14% chance to use a private WC Stall & Porcelain Toilet (real door open/close + smooth sit/stand!)
  if (roll < 0.14) {
    const toilets = m.spec.seats.filter((s) => s.kind === "toilet");
    const chosen = toilets[Math.floor(m.random() * toilets.length)];
    const busy =
      chosen &&
      ([...m.roles.values()].some((r) => r.seatId === chosen.id) ||
        m.npcs.some((o) => o !== npc && o.targetSeat === chosen.id));
    if (chosen && !busy) {
      const wcNode = graph.indexById.get("wc_hall") ?? closestVisitorNavNode({ x: m.spec.wc.minX + 2.4, y: 0, z: m.spec.wc.z }, m.spec);
      const path = museumForwardPath(curNode, wcNode, npc.prevNode, m.spec, true);
      npc.activity = "bench";
      npc.targetSeat = chosen.id;
      npc.wcStage = "to-door";
      npc.state = "walk";
      npc.route = path;
      return;
    }
  }

  // ~20% chance to walk to an unoccupied velvet bench, dining chair, or cafe chair and smoothly sit down!
  if (roll < 0.34) {
    const publicSeats = m.spec.seats.filter((s) => s.kind === "bench" || s.kind === "chair");
    const chosen = publicSeats[Math.floor(m.random() * publicSeats.length)];
    const busy =
      chosen &&
      ([...m.roles.values()].some((r) => r.seatId === chosen.id) ||
        m.npcs.some((o) => o !== npc && o.targetSeat === chosen.id));
    if (chosen && !busy) {
      const appr = seatApproachPoint(chosen.at, chosen.yaw);
      const seatNode = closestVisitorNavNode({ x: appr[0], y: appr[1], z: appr[2] }, m.spec);
      const path = museumForwardPath(curNode, seatNode, npc.prevNode, m.spec, true);
      npc.activity = "bench";
      npc.targetSeat = chosen.id;
      npc.wcStage = "none";
      npc.state = "walk";
      npc.route = path;
      return;
    }
  }

  // ~14% chance to visit the Large Upstairs Tầng 2 Disco Dance Floor along a continuous forward path!
  if (roll < 0.48) {
    const discoNode = closestVisitorNavNode({ x: m.spec.dance.x, y: m.spec.dance.y, z: m.spec.dance.z }, m.spec);
    const path = museumForwardPath(curNode, discoNode, npc.prevNode, m.spec, true);
    npc.activity = "dance";
    npc.targetSeat = -1;
    npc.wcStage = "none";
    npc.state = "walk";
    npc.route = path;
    return;
  }

  // ~18% chance to briefly admire a painting or 3D artifact ALREADY nearby on the same floor (zero U-turn!)
  if (roll < 0.66) {
    const nearArt = m.spec.artworks.find(
      (a) =>
        !(a.kind === "artifact" && m.artworks[a.id].stolen) &&
        sameFloor(p.y, a.viewAt[1]) &&
        flatDist(p, { x: a.viewAt[0], z: a.viewAt[2] }) < 6.0,
    );
    if (nearArt) {
      npc.activity = "art";
      npc.targetArt = nearArt.id;
      npc.targetSeat = -1;
      npc.wcStage = "none";
      npc.state = "walk";
      return;
    }
  }

  // Otherwise keep walking seamlessly nonstop across distant wings & BOTH floors!
  ensureVisitorRoute(m, npc);
}

/**
 * Drives ALL museum NPCs using the EXACT same 11-body Rapier ragdoll + `steer()` + `applyMuseumPose`
 * physics engine as real players — identical walk speed, fluid sway, gestures, and zero running in place!
 */
export function prepareMuseumNpcs(r: Round, m: MuseumState, dt: number) {
  for (const npc of m.npcs) {
    if (npc.kind === "officer") {
      if (!npc.doll || !npc.pilot) continue;
      const p = posOf(npc.doll);
      npc.x = p.x;
      npc.y = p.y;
      npc.z = p.z;
      npc.yaw = npc.pilot.facing;
      npc.pilot.pose = undefined;

      if (!npc.hasKey && npc.keyCooldown > 0 && r.seconds >= npc.keyCooldown) {
        npc.hasKey = true;
        npc.keyCooldown = 0;
      }
      if (r.seconds < npc.stunnedUntil) {
        npc.pilot.input = idleInput(npc.pilot.facing);
        steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
        continue;
      }

      // Extra AI Police officer locking cell after dropping prisoner
      if (npc.aiLockingCell) {
        if (p.x > m.spec.jail.barsX + 0.9) {
          m.jailDoorOpen = false;
          npc.aiLockingCell = false;
          npc.pilot.input = idleInput(Math.PI / 2);
          steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
          continue;
        }
        const exitPt: Point3 = { x: m.spec.jail.barsX + 1.5, y: 0, z: m.spec.jail.corridorZ };
        const yaw = Math.atan2(exitPt.x - p.x, exitPt.z - p.z);
        npc.pilot.speedScale = COP_PACE_SCALE;
        npc.pilot.input = { ...idleInput(yaw), mz: 1 };
        steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
        continue;
      }

      // Extra AI Police officer carrying a captured Thief overhead straight into the open cell!
      const carrying = carryForOfficer(m, npc.id);
      if (carrying) {
        const thiefDoll = dollById(r, m, carrying.thiefId);
        const scooping = r.seconds - carrying.startedAt < SCOOP_DURATION;
        npc.uvOn = false;
        npc.state = "chase";
        if (nearJailDoor(p, m.spec) && !m.jailDoorOpen) {
          m.jailDoorOpen = true;
        }
        const dest: Point3 = m.jailDoorOpen
          ? { x: m.spec.jail.inside[0] + 0.8, y: 0, z: m.spec.jail.corridorZ }
          : m.spec.jail.door;
        const stepDest = nextMuseumWaypoint(p, dest, m.spec);
        const yaw = Math.atan2(stepDest.x - p.x, stepDest.z - p.z);
        npc.pilot.speedScale = scooping ? 0 : COP_CARRY_SPRINT;
        npc.pilot.input = scooping ? idleInput(yaw) : { ...idleInput(yaw), mz: 1, sprint: true };
        npc.pilot.pose = thiefDoll
          ? scooping
            ? { kind: "arrest-scoop", target: thiefDoll }
            : { kind: "arrest-carry", target: thiefDoll }
          : undefined;
        if (!scooping && m.jailDoorOpen && p.x < m.spec.jail.barsX - 1.1) {
          const idx = m.carries.indexOf(carrying);
          if (idx >= 0) m.carries.splice(idx, 1);
          dropCarriedThief(r, m, carrying, true);
          npc.aiLockingCell = true;
        }
        steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
        continue;
      }

      npc.uvOn = Math.floor((r.seconds + 2.5) / 5) % 2 === 0;
      if (npc.uvOn) {
        npc.pilot.pose = { kind: "uv-hold" };
        runUvScan(r, m, p, npc.pilot.facing);
      }

      const suspect = r.phase === "fight" ? spotSuspiciousThief(r, m, p, npc.pilot.facing, npc.uvOn) : null;
      if (suspect) {
        npc.state = "chase";
        npc.chaseId = suspect.person.id;
        const targetPos = posOf(suspect.doll);
        const stepDest = nextMuseumWaypoint(p, targetPos, m.spec);
        const yaw = Math.atan2(stepDest.x - p.x, stepDest.z - p.z);
        npc.pilot.speedScale = COP_PACE_SCALE;
        npc.pilot.input = { ...idleInput(yaw), mz: 1, sprint: true };
        if (sameFloor(p.y, targetPos.y) && flatDist(p, targetPos) < 2.2 && r.seconds >= npc.nextArrestAt) {
          npc.nextArrestAt = r.seconds + 2.0;
          startCarry(r, m, suspect, npc.id);
        }
        steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
        continue;
      }

      npc.state = "walk";
      npc.chaseId = "";
      const art = m.spec.artworks[npc.targetArt];
      const goal: Point3 = { x: art.viewAt[0], y: art.viewAt[1], z: art.viewAt[2] };
      if (sameFloor(p.y, goal.y) && flatDist(p, goal) < 1.55) {
        npc.timer -= dt;
        npc.stuckTimer = 0;
        const faceArt = Math.atan2(art.at[0] - p.x, art.at[2] - p.z);
        npc.pilot.input = idleInput(faceArt);
        if (npc.timer <= 0) {
          npc.targetArt = (npc.targetArt + 1 + Math.floor(m.random() * 2)) % m.spec.artworks.length;
          npc.timer = 2.4 + m.random() * 2.5;
        }
      } else {
        npc.stuckTimer += dt;
        if (npc.stuckTimer >= 1.8) {
          const moved = Math.hypot(p.x - npc.lastCheckX, p.z - npc.lastCheckZ) + Math.abs(p.y - npc.lastCheckY);
          npc.stuckTimer = 0;
          npc.lastCheckX = p.x;
          npc.lastCheckY = p.y;
          npc.lastCheckZ = p.z;
          if (moved < 0.45) {
            npc.targetArt = (npc.targetArt + 1 + Math.floor(m.random() * 3)) % m.spec.artworks.length;
          }
        }
        const stepDest = nextMuseumWaypoint(p, goal, m.spec);
        const yaw = Math.atan2(stepDest.x - p.x, stepDest.z - p.z);
        npc.pilot.speedScale = COP_PACE_SCALE * 0.88;
        npc.pilot.input = { ...idleInput(yaw), mz: 1 };
      }
      steer(r.world, npc.doll, npc.pilot, dt, r.seconds);
      continue;
    }

    // === SOLID PHYSICAL VISITOR NPC (continuous zero-U-turn tour, real object/WC interactions & museum panic!) ===
    const p: Point3 = { x: npc.x, y: npc.y, z: npc.z };
    const graph = museumNavGraph(m.spec);
    const seat = npc.targetSeat >= 0 ? m.spec.seats[npc.targetSeat] : undefined;
    const panicking = m.panicUntil > r.seconds;
    const walkScale = panicking ? PANIC_RUN_SCALE : GALLERY_WALK_SCALE;

    // 1. Smooth 3-phase sitting lifecycle (`down` -> `hold` -> `up`, ZERO teleporting!)
    if (npc.sitPhase !== "idle" && seat) {
      if (npc.sitPhase === "down") {
        npc.sitElapsed += dt;
        const prog = Math.min(1, npc.sitElapsed / SIT_DOWN_TIME);
        const fr = computeSitFrame(
          { at: seat.at, yaw: seat.yaw, phase: "down", progress: prog, from: npc.sitFrom, fromYaw: npc.sitFromYaw },
          r.seconds,
        );
        npc.x = fr.pelvisPos.x;
        npc.y = seat.at[1];
        npc.z = fr.pelvisPos.z;
        npc.yaw = fr.yaw;
        npc.vx = npc.vz = npc.speed = 0;
        if (prog >= 1) {
          npc.sitPhase = "hold";
          npc.sitElapsed = 0;
          npc.timer = 4.2 + m.random() * 4.5;
        }
      } else if (npc.sitPhase === "hold") {
        npc.timer -= dt;
        npc.vx = npc.vz = npc.speed = 0;
        npc.yaw = seat.yaw;
        const takenByPlayer = [...m.roles.values()].some((role) => role.seatId === seat.id);
        if (takenByPlayer || panicking || npc.timer <= 0) {
          if (seat.kind === "toilet" && seat.id < m.wcStallOpen.length) {
            m.wcStallOpen[seat.id] = true;
            npc.wcStage = "exit";
          }
          npc.sitPhase = "up";
          npc.sitElapsed = 0;
          npc.sitFrom = seatApproachPoint(seat.at, seat.yaw);
          npc.sitFromYaw = seat.yaw;
        }
      } else if (npc.sitPhase === "up") {
        npc.sitElapsed += dt * (panicking ? 1.5 : 1);
        const prog = Math.min(1, npc.sitElapsed / STAND_UP_TIME);
        const fr = computeSitFrame(
          { at: seat.at, yaw: seat.yaw, phase: "up", progress: prog, from: npc.sitFrom, fromYaw: npc.sitFromYaw },
          r.seconds,
        );
        npc.x = fr.pelvisPos.x;
        npc.y = seat.at[1];
        npc.z = fr.pelvisPos.z;
        npc.yaw = fr.yaw;
        npc.vx = npc.vz = npc.speed = 0;
        if (prog >= 1) {
          if (seat.kind === "toilet" && npc.wcStage === "exit") {
            npc.sitPhase = "idle";
            npc.sitElapsed = 0;
            npc.state = "walk";
          } else {
            resumeVisitorTour(m, npc);
          }
        }
      }
      syncNpcBody(npc);
      continue;
    }

    // 2. Brief painting admire or Tầng 2 Disco dance stop -> immediately breaks out if Panic Alarm rings!
    if (npc.state === "admire") {
      npc.timer -= dt;
      const art = m.spec.artworks[npc.targetArt];
      let targetYaw = npc.yaw;
      if (panicking) {
        resumeVisitorTour(m, npc);
      } else if (npc.activity === "dance") {
        if (npc.timer <= 0 || !inDanceFloor(p, m.spec)) resumeVisitorTour(m, npc);
      } else if (npc.timer <= 0 || (art && art.kind === "artifact" && m.artworks[art.id].stolen)) {
        resumeVisitorTour(m, npc);
      } else if (art) {
        targetYaw = Math.atan2(art.at[0] - npc.x, art.at[2] - npc.z);
      }
      stepVisitorMotion(npc, null, targetYaw, walkScale, m.spec, dt, { x: 0, z: 0 });
      syncNpcBody(npc);
      continue;
    }

    // 3. Determine current forward target along persistent pre-queued route (plus real WC Stall door/toilet interaction!)
    let steerTarget: Point3;
    let allowWcStall = false;
    if (npc.activity === "bench" && seat && seat.kind === "toilet") {
      const stall = m.spec.wc.stalls[seat.id];
      const taken = [...m.roles.values()].some((role) => role.seatId === seat.id);
      if (npc.wcStage === "exit" && stall) {
        allowWcStall = true;
        m.wcStallOpen[stall.id] = true;
        const outPt: Point3 = { x: stall.doorAt.x - 1.35, y: 0, z: stall.doorAt.z };
        if (npc.x <= stall.doorAt.x - 1.05) {
          m.wcStallOpen[stall.id] = false;
          resumeVisitorTour(m, npc);
          steerTarget = graph.nodes[npc.route[0]].p;
        } else {
          steerTarget = outPt;
        }
      } else if (taken || panicking || !stall) {
        resumeVisitorTour(m, npc);
        steerTarget = graph.nodes[npc.route[0]].p;
      } else if (npc.wcStage === "to-door") {
        const doorFront: Point3 = { x: stall.doorAt.x - 1.15, y: 0, z: stall.doorAt.z };
        if (npc.route.length > 0) {
          const wpNode = graph.nodes[npc.route[0]];
          const popR = wpNode.id.includes("stair") ? 0.9 : 1.45;
          if (sameFloor(npc.y, wpNode.p.y) && flatDist(p, wpNode.p) < popR) {
            npc.prevNode = npc.route.shift()!;
          }
        }
        if (npc.route.length === 0 && sameFloor(npc.y, 0) && flatDist(p, doorFront) < 0.72) {
          m.wcStallOpen[stall.id] = true;
          if (m.wcStallAngles[stall.id] > 0.65) {
            npc.wcStage = "enter";
          } else {
            stepVisitorMotion(npc, null, Math.PI / 2, walkScale, m.spec, dt, { x: 0, z: 0 });
            syncNpcBody(npc);
            continue;
          }
        }
        steerTarget = npc.route.length > 0 ? graph.nodes[npc.route[0]].p : doorFront;
      } else {
        // Walking inside the open stall -> close stall door behind -> smoothly sit down on big toilet!
        allowWcStall = true;
        const appr = seatApproachPoint(seat.at, seat.yaw);
        const apprPt: Point3 = { x: appr[0], y: appr[1], z: appr[2] };
        if (sameFloor(npc.y, 0) && flatDist(p, apprPt) < 0.62) {
          m.wcStallOpen[stall.id] = false;
          npc.sitFrom = [npc.x, seat.at[1], npc.z];
          npc.sitFromYaw = npc.yaw;
          npc.sitPhase = "down";
          npc.sitElapsed = 0;
          npc.state = "admire";
          syncNpcBody(npc);
          continue;
        }
        steerTarget = apprPt;
      }
    } else if (npc.activity === "bench" && seat) {
      const taken = [...m.roles.values()].some((role) => role.seatId === seat.id);
      if (taken || panicking) {
        resumeVisitorTour(m, npc);
        steerTarget = graph.nodes[npc.route[0]].p;
      } else {
        const appr = seatApproachPoint(seat.at, seat.yaw);
        const apprPt: Point3 = { x: appr[0], y: appr[1], z: appr[2] };
        if (npc.route.length > 0) {
          const wpNode = graph.nodes[npc.route[0]];
          const popR = wpNode.id.includes("stair") ? 0.9 : 1.45;
          if (sameFloor(npc.y, wpNode.p.y) && flatDist(p, wpNode.p) < popR) {
            npc.prevNode = npc.route.shift()!;
          }
        }
        if (npc.route.length === 0 && sameFloor(npc.y, apprPt.y) && flatDist(p, apprPt) < 0.65) {
          // Smoothly begin Sit-Down animation right from where the NPC is standing (NO teleport!)
          npc.sitFrom = [npc.x, seat.at[1], npc.z];
          npc.sitFromYaw = npc.yaw;
          npc.sitPhase = "down";
          npc.sitElapsed = 0;
          npc.state = "admire";
          syncNpcBody(npc);
          continue;
        }
        steerTarget = npc.route.length > 0 ? graph.nodes[npc.route[0]].p : apprPt;
      }
    } else if (npc.activity === "dance" && !panicking) {
      const discoPt: Point3 = { x: m.spec.dance.x, y: m.spec.dance.y, z: m.spec.dance.z };
      if (npc.route.length > 0) {
        const wpNode = graph.nodes[npc.route[0]];
        const popR = wpNode.id.includes("stair") ? 0.9 : 1.45;
        if (sameFloor(npc.y, wpNode.p.y) && flatDist(p, wpNode.p) < popR) {
          npc.prevNode = npc.route.shift()!;
        }
      }
      if (npc.route.length === 0 && sameFloor(npc.y, discoPt.y) && flatDist(p, discoPt) < 2.2) {
        npc.state = "admire";
        npc.timer = 4.2 + m.random() * 4.5;
        stepVisitorMotion(npc, null, npc.yaw, walkScale, m.spec, dt, { x: 0, z: 0 });
        syncNpcBody(npc);
        continue;
      }
      steerTarget = npc.route.length > 0 ? graph.nodes[npc.route[0]].p : discoPt;
    } else if (npc.activity === "art" && !panicking) {
      const art = m.spec.artworks[npc.targetArt];
      const artPt: Point3 = { x: art.viewAt[0], y: art.viewAt[1], z: art.viewAt[2] };
      if (sameFloor(npc.y, artPt.y) && flatDist(p, artPt) < 1.25) {
        npc.state = "admire";
        npc.timer = 3.2 + m.random() * 3.8;
        stepVisitorMotion(npc, null, Math.atan2(art.at[0] - npc.x, art.at[2] - npc.z), walkScale, m.spec, dt, { x: 0, z: 0 });
        syncNpcBody(npc);
        continue;
      }
      steerTarget = artPt;
    } else {
      // Continuous seamless Grand Tour (or frantic panic sprint!) around the ENTIRE 2-floor museum!
      ensureVisitorRoute(m, npc);
      let wpNode = graph.nodes[npc.route[0]];
      const popR = wpNode.id.includes("stair") ? 0.92 : 1.5;
      if (sameFloor(npc.y, wpNode.p.y) && flatDist(p, wpNode.p) < popR) {
        npc.prevNode = npc.route.shift()!;
        if (!panicking) npc.nodesUntilStop--;
        ensureVisitorRoute(m, npc);
        if (!panicking && npc.nodesUntilStop <= 0) {
          npc.nodesUntilStop = 5 + Math.floor(m.random() * 6);
          maybePickTourActivity(m, npc);
        }
        ensureVisitorRoute(m, npc);
        wpNode = graph.nodes[npc.route[0]];
      }
      steerTarget = wpNode.p;
    }

    // Gentle route recovery ONLY if physically knocked very far off-track by players (NO random teleporting!)
    npc.stuckTimer += dt;
    if (npc.stuckTimer >= 2.2) {
      const moved = Math.hypot(npc.x - npc.lastCheckX, npc.z - npc.lastCheckZ) + Math.abs(npc.y - npc.lastCheckY);
      npc.stuckTimer = 0;
      npc.lastCheckX = npc.x;
      npc.lastCheckY = npc.y;
      npc.lastCheckZ = npc.z;
      if (moved < 0.35 && npc.wcStage === "none") {
        npc.route = [];
        resumeVisitorTour(m, npc);
      }
    }

    // Soft crowd separation between NPCs + real physical bump wobble when nudged by players/officers!
    let pushX = 0;
    let pushZ = 0;
    let bumpX = 0;
    let bumpZ = 0;
    for (const other of m.npcs) {
      if (other === npc || !sameFloor(npc.y, other.y)) continue;
      const sx = npc.x - other.x;
      const sz = npc.z - other.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 0.92) {
        const push = ((0.92 - sd) / 0.92) * 1.35;
        pushX += (sx / sd) * push;
        pushZ += (sz / sd) * push;
      }
    }
    for (const f of r.fighters) {
      if (f.out || f.person.away) continue;
      const fp = posOf(f.doll);
      if (!sameFloor(npc.y, fp.y)) continue;
      const sx = npc.x - fp.x;
      const sz = npc.z - fp.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 1.05) {
        const fv = f.doll.part("pelvis").linvel();
        const fSpeed = Math.hypot(fv.x, fv.z);
        const strength = ((1.05 - sd) / 1.05) * (1.8 + fSpeed * 0.55);
        bumpX += (sx / sd) * strength;
        bumpZ += (sz / sd) * strength;
      }
    }

    const dx = steerTarget.x - npc.x;
    const dz = steerTarget.z - npc.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08) {
      const dir = { x: dx / dist, z: dz / dist };
      const targetYaw = Math.atan2(dx, dz);
      stepVisitorMotion(npc, dir, targetYaw, walkScale, m.spec, dt, { x: pushX, z: pushZ }, { x: bumpX, z: bumpZ }, allowWcStall);
    } else {
      stepVisitorMotion(npc, null, npc.yaw, walkScale, m.spec, dt, { x: pushX, z: pushZ }, { x: bumpX, z: bumpZ }, allowWcStall);
    }
    syncNpcBody(npc);
  }
}

function completeArtworkTheft(
  r: Round,
  m: MuseumState,
  f: Fighter,
  st: MuseumActorRole,
  art: MuseumArtworkState,
  spec: MuseumArtworkPlacement,
  pixels: string,
  similarity: number,
  leavesPaint: boolean,
) {
  art.stolen = true;
  art.fakePixels = pixels;
  art.similarity = similarity;
  art.by = f.person.id;
  art.stolenAt = r.seconds;
  st.painting = -1;
  st.admiring = -1;
  st.swappedCount++;

  const alertDuration = leavesPaint ? PAINT_STAIN_DURATION : ARTIFACT_ALERT_DURATION;
  if (leavesPaint) {
    st.paintStainUntil = r.seconds + PAINT_STAIN_DURATION;
    st.stainColor = dominantPaintColor(pixels);
  } else {
    // Stealing a guarded 3D artifact leaves golden dust traces for 12s under Police UV light!
    st.paintStainUntil = Math.max(st.paintStainUntil, r.seconds + 12);
    st.stainColor = 4;
  }
  m.lastTheftLocation = spec.room;
  m.theftAlertUntil = r.seconds + alertDuration;
  m.theftAlertDuration = alertDuration;

  const total = swappedCount(m);
  if (total >= m.goal && !m.exitOpen) {
    m.exitOpen = true;
    announce(m, r.seconds, "Cửa Nam đã mở · Chạy ra xe tải!", true);
  } else {
    announce(m, r.seconds, spec.room, true);
  }
}

export function museumAction(
  r: Round,
  m: MuseumState,
  f: Fighter,
  action:
    | { type: "throw" }
    | { type: "escape" }
    | { type: "admire" }
    | { type: "uvToggle" }
    | { type: "doorToggle" }
    | { type: "roomAction" }
    | { type: "heistStart"; artwork: number }
    | { type: "heistPhotoDone"; artwork: number }
    | { type: "heistCancel" }
    | { type: "heistPaste"; artwork: number; pixels: string }
    | { type: "artifactDone"; artwork: number }
    | { type: "artifactTrip"; artwork: number }
    | { type: "truckLoad" },
) {
  const st = roleOf(m, f.person.id);
  const p = posOf(f.doll);
  if (carryForThief(m, f.person.id)) return;
  if (r.phase !== "fight" && action.type !== "heistCancel") return;

  if (action.type === "uvToggle") {
    if (st.role !== "police" || carryForOfficer(m, f.person.id)) return;
    st.uvOn = !st.uvOn;
    return;
  }

  // Open/Close individual WC Stall Doors (anyone!) or Prison Cell Gate (Police anytime, OR Key-holding Thief once!)
  if (action.type === "doorToggle") {
    const stall = nearWcStallDoor(p, m.spec);
    if (stall >= 0) {
      m.wcStallOpen[stall] = !m.wcStallOpen[stall];
      return;
    }
    if (nearJailDoor(p, m.spec)) {
      if (st.role === "police") {
        m.jailDoorOpen = !m.jailDoorOpen;
        return;
      }
      if (st.role === "thief" && st.hasKey && !m.jailDoorOpen) {
        m.jailDoorOpen = true;
        st.hasKey = false;
        announce(m, r.seconds, "Tầng 1 · Trại Giam Tây Nam", true);
        return;
      }
    }
    return;
  }

  // Interactive Sitting (smooth sit-down & stand-up animations!) & Tầng 2 Disco Dancing (for BOTH Police & Thieves!)
  if (action.type === "roomAction") {
    if (st.jailed || st.heistStage !== "idle" || carryForOfficer(m, f.person.id)) return;
    if (st.seatId >= 0) {
      const curSeat = m.spec.seats[st.seatId];
      if (!curSeat) {
        st.seatId = -1;
        st.seatPhase = "idle";
      } else if (st.seatPhase === "hold") {
        st.seatPhase = "up";
        st.seatFrom = seatApproachPoint(curSeat.at, curSeat.yaw);
        st.seatFromYaw = curSeat.yaw;
        st.seatPhaseAt = r.seconds;
      } else if (st.seatPhase === "down") {
        const prog = Math.max(0, Math.min(1, (r.seconds - st.seatPhaseAt) / SIT_DOWN_TIME));
        st.seatPhase = "up";
        st.seatFrom = seatApproachPoint(curSeat.at, curSeat.yaw);
        st.seatFromYaw = curSeat.yaw;
        st.seatPhaseAt = r.seconds - (1 - prog) * STAND_UP_TIME;
      }
      return;
    }
    if (st.dancing) {
      st.dancing = false;
      return;
    }
    const seat = seatInReach(p, m.spec);
    if (seat) {
      const taken = [...m.roles.values()].some((other) => other.seatId === seat.id);
      if (!taken) {
        const dx = p.x - seat.at[0];
        const dz = p.z - seat.at[2];
        const dist = Math.hypot(dx, dz);
        const scale = dist > 1.25 ? 1.25 / dist : 1;
        st.seatId = seat.id;
        st.seatPhase = "down";
        st.seatPhaseAt = r.seconds;
        st.seatFrom = [seat.at[0] + dx * scale, seat.at[1], seat.at[2] + dz * scale];
        st.seatFromYaw = f.pilot.facing;
        st.admiring = -1;
        return;
      }
    }
    if (inDanceFloor(p, m.spec)) {
      st.dancing = true;
      st.admiring = -1;
    }
    return;
  }

  if (action.type === "admire") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "idle") return;
    if (st.admiring >= 0) {
      st.admiring = -1;
      return;
    }
    const art = artworkInReach(p, m.spec);
    if (art >= 0 && !(m.spec.artworks[art].kind === "artifact" && m.artworks[art].stolen)) {
      st.admiring = art;
      st.seatId = -1;
      st.dancing = false;
    }
    return;
  }

  if (action.type === "heistStart") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "idle") return;
    const art = m.artworks[action.artwork];
    if (!art || art.stolen) return;
    const spec = m.spec.artworks[action.artwork];
    if (!inArtworkReach(p, spec, 3.8)) return;
    st.admiring = -1;
    st.seatId = -1;
    st.dancing = false;
    // 3D Artifacts are protected by a 3-Ring Laser & Weight Security Lock (NO instant 1-press steal!)
    if (spec.kind === "artifact") {
      st.heistStage = "artifact-lock";
      st.heistArt = action.artwork;
      st.artifactOpen = action.artwork;
      st.photoOpen = -1;
      st.painting = -1;
      st.heistStageAt = r.seconds;
      return;
    }
    // Step 1: Open interactive Camera Viewfinder — player must align angle & frame properly to pass!
    st.heistStage = "photo";
    st.heistArt = action.artwork;
    st.photoOpen = action.artwork;
    st.painting = -1;
    st.artifactOpen = -1;
    st.heistStageAt = r.seconds;
    return;
  }

  if (action.type === "artifactTrip") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "artifact-lock" || st.heistArt !== action.artwork) return;
    const spec = m.spec.artworks[action.artwork];
    if (!spec) return;
    // Missing a security laser ring trips a localized alarm so Police immediately rush to this room!
    m.lastTheftLocation = `${spec.room} · Chạm cảm biến!`;
    m.theftAlertUntil = r.seconds + 10;
    m.theftAlertDuration = 10;
    announce(m, r.seconds, `${spec.room} · Báo động tủ kính!`, true);
    return;
  }

  if (action.type === "artifactDone") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "artifact-lock" || st.heistArt !== action.artwork) return;
    const art = m.artworks[action.artwork];
    const spec = m.spec.artworks[action.artwork];
    if (!art || art.stolen || !spec || !inArtworkReach(p, spec, 4.1)) {
      resetHeist(st);
      return;
    }
    // Security disarmed -> physical grab & stash animation (`artifact-grab`) before artifact disappears!
    st.artifactOpen = -1;
    st.heistStage = "artifact-grab";
    st.heistStageAt = r.seconds;
    return;
  }

  if (action.type === "truckLoad") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "idle") return;
    if (!m.exitOpen || m.escapePhase !== "none") return;
    if (!nearGetawayTruck(p, m.spec)) return;
    st.admiring = -1;
    st.seatId = -1;
    st.seatPhase = "idle";
    st.dancing = false;
    m.escapePhase = "loading";
    m.escapeBy = f.person.id;
    m.escapeAt = r.seconds;
    announce(m, r.seconds, "Đang chất kho báu lên xe tải!", true);
    return;
  }

  if (action.type === "heistPhotoDone") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "photo" || st.heistArt !== action.artwork) return;
    const art = m.artworks[action.artwork];
    const spec = m.spec.artworks[action.artwork];
    if (!art || art.stolen || !spec || !inArtworkReach(p, spec, 4.1)) {
      resetHeist(st);
      return;
    }
    // Step 1 passed -> open Step 2 (`PaintingStudio` to paint the forgery!)
    st.photoOpen = -1;
    st.heistStage = "draw";
    st.painting = action.artwork;
    st.heistStageAt = r.seconds;
    return;
  }

  if (action.type === "heistCancel") {
    if (st.heistStage !== "idle" || st.painting >= 0 || st.photoOpen >= 0 || st.artifactOpen >= 0) resetHeist(st);
    return;
  }

  if (action.type === "heistPaste") {
    if (st.role !== "thief" || st.jailed) return;
    const art = m.artworks[action.artwork];
    const spec = m.spec.artworks[action.artwork];
    if (!art || art.stolen) {
      resetHeist(st);
      return;
    }
    if (!inArtworkReach(p, spec, 4.1)) {
      resetHeist(st);
      return;
    }
    const sim = computeSimilarity(spec.reference, action.pixels);
    // Enforce configurable minimum similarity threshold!
    if (sim < m.minSimilarity) return;
    // Step 2 passed -> Step 3a (`takeoff`: pull real painting off wall) -> Step 3b (`bag`: stash in bag) -> Step 4 (`hang`: mount fake)!
    st.photoOpen = -1;
    st.painting = -1;
    st.heistArt = action.artwork;
    st.pendingPixels = action.pixels;
    st.pendingSimilarity = sim;
    st.heistStage = "takeoff";
    st.heistStageAt = r.seconds;
    return;
  }

  // `E` (`escape`) for Thieves: pickpocket Police key once charged (2s near cop)!
  if (action.type === "escape") {
    if (st.role !== "thief" || st.jailed || st.heistStage !== "idle") return;
    if (!st.hasKey && st.pickpocketProgress >= PICKPOCKET_TIME - 1e-4) {
      const target = findKeyOfficerNear(r, m, p, f.person.id);
      if (target) {
        if (target.kind === "fighter") {
          target.role.hasKey = false;
          target.role.keyCooldown = r.seconds + KEY_RESPAWN_DELAY;
        } else {
          target.npc.hasKey = false;
          target.npc.keyCooldown = r.seconds + KEY_RESPAWN_DELAY;
        }
        st.hasKey = true;
        st.pickpocketProgress = 0;
        announce(m, r.seconds, "Mất Chìa Khoá!", true);
      }
    }
    return;
  }

  // `F` (`throw`):
  // - For Police ALREADY carrying a Thief: gently drop/release them (e.g. inside the open Prison Cell!).
  // - For Police NOT carrying: grab & hoist a suspect overhead!
  // - For free Thief: manual shoulder-shove ram against a carrying Police officer to rescue a teammate!
  if (action.type === "throw") {
    if (st.role === "thief" && !st.jailed && st.heistStage === "idle") {
      const idx = m.carries.findIndex((c) => {
        const copDoll = dollById(r, m, c.officerId);
        if (!copDoll) return false;
        const cp = posOf(copDoll);
        return sameFloor(p.y, cp.y) && flatDist(p, cp) < 2.2;
      });
      if (idx >= 0) {
        const [carry] = m.carries.splice(idx, 1);
        dropCarriedByRam(r, m, carry, f);
      }
      return;
    }

    if (st.role !== "police") return;
    const activeCarry = carryForOfficer(m, f.person.id);
    if (activeCarry) {
      const idx = m.carries.indexOf(activeCarry);
      if (idx >= 0) m.carries.splice(idx, 1);
      dropCarriedThief(r, m, activeCarry, true);
      return;
    }
    const facing = f.pilot.input.yaw;
    let bestFighter: Fighter | null = null;
    let bestFighterD = 2.55;
    for (const target of r.fighters) {
      if (target === f || target.out) continue;
      const tRole = roleOf(m, target.person.id);
      if (tRole.role !== "thief" || tRole.jailed || carryForThief(m, target.person.id)) continue;
      const tp = posOf(target.doll);
      if (!sameFloor(p.y, tp.y)) continue;
      const d = flatDist(p, tp);
      const ang = Math.abs(angleDiff(facing, Math.atan2(tp.x - p.x, tp.z - p.z)));
      if (d < bestFighterD && ang < 1.1) {
        bestFighterD = d;
        bestFighter = target;
      }
    }

    let bestNpc: MuseumNpc | null = null;
    let bestNpcD = 2.55;
    for (const npc of m.npcs) {
      if (npc.kind !== "visitor") continue;
      const np = npc.doll ? posOf(npc.doll) : { x: npc.x, y: npc.y, z: npc.z };
      if (!sameFloor(p.y, np.y)) continue;
      const d = flatDist(p, np);
      const ang = Math.abs(angleDiff(facing, Math.atan2(np.x - p.x, np.z - p.z)));
      if (d < bestNpcD && ang < 1.1) {
        bestNpcD = d;
        bestNpc = npc;
      }
    }

    if (bestFighter && bestFighterD <= bestNpcD) {
      startCarry(r, m, bestFighter, f.person.id);
    } else if (bestNpc) {
      f.health.stunnedUntil = r.seconds + WRONG_ARREST_STUN;
      // Arresting an innocent Visitor NPC triggers the Museum Panic Alarm — everyone sprints in chaos!
      triggerMuseumPanic(r, m);
    }
  }
}

function endMuseumMatch(r: Round, m: MuseumState, winnerTeam: "thieves" | "police", winnerId: string, msg: string) {
  m.winnerTeam = winnerTeam;
  r.winner = winnerId;
  r.phase = "done";
  r.remaining = 5; // 5 seconds of live play before auto-reset (no pause screen!)
  m.carries = [];
  for (const f of r.fighters) {
    const st = roleOf(m, f.person.id);
    resetHeist(st);
    st.seatId = -1;
    st.seatPhase = "idle";
    st.dancing = false;
    f.pilot.pose = undefined;
    if ((winnerTeam === "thieves" && st.role === "thief") || (winnerTeam === "police" && st.role === "police")) {
      f.person.wins++;
    }
  }
  announce(m, r.seconds, msg, true);
}

export function stepMuseum(r: Round, m: MuseumState, dt: number) {
  // 0. Smoothly swing the Prison Cell Gate & WC Room Door colliders!
  stepDoors(m, dt);

  // 1. Check active Police carries: teammates can ram Police to knock them down and rescue!
  //    (Police drops the Thief inside the open cell with F, then steps out & locks the gate with E!)
  const remainingCarries: ActiveCarry[] = [];
  for (const carry of m.carries) {
    const officerDoll = dollById(r, m, carry.officerId);
    const thief = r.fighters.find((f) => f.person.id === carry.thiefId && !f.out && !f.person.away);
    if (!officerDoll || !thief) continue;

    const copPos = posOf(officerDoll);

    // Check if a free Thief teammate ran & rammed into the carrying Police officer!
    let rescuedBy: Fighter | null = null;
    if (r.seconds - carry.startedAt >= 0.35) {
      for (const other of r.fighters) {
        if (other.out || other.person.away || other.person.id === carry.thiefId) continue;
        const oRole = roleOf(m, other.person.id);
        if (oRole.role !== "thief" || oRole.jailed || carryForThief(m, other.person.id)) continue;
        const op = posOf(other.doll);
        if (!sameFloor(copPos.y, op.y)) continue;
        const dist = flatDist(copPos, op);
        const vel = other.doll.part("pelvis").linvel();
        const speed = Math.hypot(vel.x, vel.z);
        if (dist < 1.58 && speed > 1.35) {
          rescuedBy = other;
          break;
        }
      }
    }
    if (rescuedBy) {
      dropCarriedByRam(r, m, carry, rescuedBy);
      continue;
    }

    remainingCarries.push(carry);
  }
  m.carries = remainingCarries;

  // 2. Per-fighter updates: key cooldowns, UV scans, 4-stage heist progression, dynamic jail status, pickpocket & footprints!
  m.prints = m.prints.filter((pt) => pt.until > r.seconds);

  let lockedInCellThieves = 0;
  let totalThieves = 0;
  let escaped = false;
  let escapeeId = "";

  for (const f of r.fighters) {
    if (f.out || f.person.away) continue;
    const st = roleOf(m, f.person.id);
    const p = posOf(f.doll);

    if (st.role === "police") {
      if (!st.hasKey && st.keyCooldown > 0 && r.seconds >= st.keyCooldown) {
        st.hasKey = true;
        st.keyCooldown = 0;
      }
      if (st.uvOn && !carryForOfficer(m, f.person.id) && r.seconds >= f.health.stunnedUntil) {
        runUvScan(r, m, p, f.pilot.input.yaw);
      }
      continue;
    }

    totalThieves++;
    const isCarried = !!carryForThief(m, f.person.id);
    if (isCarried) {
      st.jailed = false;
      st.pickpocketProgress = 0;
      continue;
    }

    // Dynamic jail state: trapped ONLY when physically inside cell AND gate is closed!
    // Opening the gate lets any trapped prisoner sprint right out to freedom!
    const inCell = insideJail(p, m.spec);
    if (inCell && !m.jailDoorOpen) {
      if (!st.jailed) {
        st.jailed = true;
        st.admiring = -1;
        st.seatId = -1;
        st.seatPhase = "idle";
        st.dancing = false;
        resetHeist(st);
        f.person.deaths++;
      }
      lockedInCellThieves++;
      continue;
    }
    st.jailed = false;

    // Advance Step 3 & Step 4 painting heist sequence (nearly 2× faster during Museum Panic chaos!)
    if (st.heistStage !== "idle" && st.heistArt >= 0) {
      const art = m.artworks[st.heistArt];
      const spec = m.spec.artworks[st.heistArt];
      if (!art || art.stolen || !spec || !inArtworkReach(p, spec, 4.2)) {
        resetHeist(st);
      } else {
        const elapsed = r.seconds - st.heistStageAt;
        const mult = m.panicUntil > r.seconds ? PANIC_HEIST_SPEEDUP : 1;
        if (st.heistStage === "artifact-grab" && elapsed >= ARTIFACT_GRAB_DURATION * mult) {
          resetHeist(st);
          completeArtworkTheft(r, m, f, st, art, spec, "", 0, false);
        } else if (st.heistStage === "takeoff" && elapsed >= TAKEOFF_DURATION * mult) {
          st.heistStage = "bag";
          st.heistStageAt = r.seconds;
        } else if (st.heistStage === "bag" && elapsed >= BAG_DURATION * mult) {
          st.heistStage = "hang";
          st.heistStageAt = r.seconds;
        } else if (st.heistStage === "hang" && elapsed >= HANG_DURATION * mult) {
          const px = st.pendingPixels;
          const sim = st.pendingSimilarity;
          resetHeist(st);
          completeArtworkTheft(r, m, f, st, art, spec, px, sim, true);
        }
      }
    }

    // Charge pickpocket timer while standing within PICKPOCKET_RANGE (4.2m) of a key-holding Police officer!
    if (!st.hasKey && st.heistStage === "idle" && findKeyOfficerNear(r, m, p, f.person.id)) {
      st.pickpocketProgress = Math.min(PICKPOCKET_TIME, st.pickpocketProgress + dt);
    } else {
      st.pickpocketProgress = Math.max(0, st.pickpocketProgress - dt * 0.9);
    }

    // Drop glowing UV paint footprints at exact floor height (Tầng 1 or Tầng 2!)
    if (st.paintStainUntil > r.seconds && r.seconds - st.lastPrintAt >= 0.58 && f.pilot.grounded) {
      if (f.pilot.input.mx !== 0 || f.pilot.input.mz !== 0) {
        st.lastPrintAt = r.seconds;
        const floorY = p.y >= 3.2 ? 4.6 : 0;
        m.prints.push({ x: p.x, y: floorY, z: p.z, color: st.stainColor, until: r.seconds + 20 });
        if (m.prints.length > MAX_PRINTS) m.prints.shift();
      }
    }

    // Keep checking only physical getaway truck escape below (no instant win at doorway!)
  }

  // Advance outdoor Getaway Truck escape sequence: loading loot (1.45s) -> truck drives away (2.65s) -> Victory!
  if (r.phase === "fight" && m.escapePhase === "loading") {
    const loader = r.fighters.find((f) => f.person.id === m.escapeBy && !f.out && !f.person.away);
    if (!loader || !nearGetawayTruck(posOf(loader.doll), m.spec) || carryForThief(m, m.escapeBy)) {
      m.escapePhase = "none";
      m.escapeBy = "";
    } else if (r.seconds - m.escapeAt >= TRUCK_LOAD_DURATION) {
      m.escapePhase = "driving";
      m.escapeAt = r.seconds;
      announce(m, r.seconds, "Xe tải đang tăng tốc tẩu thoát!", true);
    }
  } else if (m.escapePhase === "driving") {
    const elapsed = Math.max(0, r.seconds - m.escapeAt);
    const prog = Math.min(1, elapsed / TRUCK_DRIVE_DURATION);
    // Realistic rev-up & fast getaway acceleration down the asphalt street (`0 -> +46m`), then coasts completely out of sight!
    const accel = prog * prog * (0.45 + 0.55 * prog);
    const coast = elapsed > TRUCK_DRIVE_DURATION ? (elapsed - TRUCK_DRIVE_DURATION) * 26 : 0;
    m.truckX = m.spec.truck.x + (m.spec.truck.exitX - m.spec.truck.x) * accel + coast;
    if (r.phase === "fight" && prog >= 1) {
      escaped = true;
      escapeeId = m.escapeBy;
    }
  }

  if (r.phase !== "fight") return;

  if (escaped) {
    endMuseumMatch(r, m, "thieves", escapeeId, "Xe tải đã chở kho báu tẩu thoát thành công!");
    return;
  }

  // Police wins ONLY once EVERY active Thief is inside the Prison Cell AND the Cell Gate is CLOSED & LOCKED!
  if (totalThieves > 0 && lockedInCellThieves === totalThieves && !m.jailDoorOpen && m.carries.length === 0 && m.escapePhase !== "driving") {
    const firstCop = r.fighters.find((f) => roleOf(m, f.person.id).role === "police");
    endMuseumMatch(r, m, "police", firstCop?.person.id ?? "", "Cảnh sát đã nhốt gọn toàn bộ băng trộm vào trại giam!");
    return;
  }

  if (m.escapePhase !== "driving" && r.seconds + 1e-6 >= m.duration) {
    r.seconds = m.duration;
    const firstCop = r.fighters.find((f) => roleOf(m, f.person.id).role === "police");
    endMuseumMatch(r, m, "police", firstCop?.person.id ?? "", "Hết giờ! Cảnh sát bảo vệ bảo tàng thành công!");
  }
}

export function museumRank(m: MuseumState, id: string) {
  const st = m.roles.get(id);
  if (!st) return 0;
  const won =
    (m.winnerTeam === "thieves" && st.role === "thief") || (m.winnerTeam === "police" && st.role === "police");
  return (won ? 100 : 0) + (st.role === "thief" ? st.swappedCount : st.caughtCount);
}

/** NPC poses are public. UV traces, roles and action progress still depend on the viewer. */
export function museumNpcViews(m: MuseumState, seconds: number) {
  const panicking = m.panicUntil > seconds;
  return m.npcs.map((n) => {
    const seat = n.targetSeat >= 0 ? m.spec.seats[n.targetSeat] : undefined;
    const pose =
      n.sitPhase !== "idle" && seat
        ? ({
            kind: "sit",
            at: seat.at,
            yaw: seat.yaw,
            phase: n.sitPhase,
            progress:
              n.sitPhase === "hold"
                ? 1
                : Math.max(0, Math.min(1, n.sitElapsed / (n.sitPhase === "down" ? SIT_DOWN_TIME : STAND_UP_TIME))),
            from: n.sitFrom,
            fromYaw: n.sitFromYaw,
          } as const)
        : panicking
          ? ({ kind: "panic" } as const)
          : n.state !== "admire"
            ? ({ kind: "walk" } as const)
            : n.activity === "dance"
              ? ({ kind: "dance" } as const)
              : ({ kind: "admire" } as const);
    return {
      id: n.id,
      kind: n.kind,
      x: Math.round(n.x * 100) / 100,
      y: Math.round(n.y * 100) / 100,
      z: Math.round(n.z * 100) / 100,
      yaw: Math.round((n.pilot ? n.pilot.facing : n.yaw) * 100) / 100,
      state: n.state,
      look: n.look,
      hasKey: n.hasKey,
      uvOn: n.uvOn,
      b: n.doll ? packBodies(n.doll.bodies) : packVisitorBodies(n, pose, seconds),
    };
  });
}

export function museumSnapshot(m: MuseumState, seconds: number, viewer?: string, npcs = museumNpcViews(m, seconds)) {
  const viewerRole = viewer ? m.roles.get(viewer) : undefined;
  const viewerIsCop = viewerRole?.role === "police";
  const viewerSeesUv = !!viewerIsCop && !!viewerRole?.uvOn;
  const police: string[] = [];
  const uvUsers: string[] = [];
  const keyHolders: string[] = [];
  const jailed: string[] = [];
  const teammates: string[] = [];
  const stained: { id: string; color: number }[] = [];
  const painting: { id: string; artwork: number }[] = [];
  const heists: {
    id: string;
    artwork: number;
    stage: "photo" | "draw" | "takeoff" | "bag" | "hang" | "artifact-lock" | "artifact-grab";
    progress: number;
  }[] = [];

  let activeStainLeft = 0;
  let stainedCount = 0;

  for (const [id, st] of m.roles) {
    if (st.role === "police") {
      police.push(id);
      if (st.uvOn) uvUsers.push(id);
      // Key indicator in 3D is shown ONLY on Police officers — Thieves hold stolen key cleanly inside their HUD Key Box!
      if (st.hasKey) keyHolders.push(id);
    } else if (!viewerIsCop) {
      teammates.push(id);
    }
    if (st.jailed) jailed.push(id);
    if (st.painting >= 0) painting.push({ id, artwork: st.painting });
    if (st.heistStage !== "idle" && st.heistArt >= 0) {
      const mult = m.panicUntil > seconds ? PANIC_HEIST_SPEEDUP : 1;
      const baseDur =
        st.heistStage === "takeoff"
          ? TAKEOFF_DURATION
          : st.heistStage === "bag"
            ? BAG_DURATION
            : st.heistStage === "artifact-grab"
              ? ARTIFACT_GRAB_DURATION
              : HANG_DURATION;
      const dur = baseDur * mult;
      const progress =
        st.heistStage === "photo" || st.heistStage === "draw" || st.heistStage === "artifact-lock"
          ? 0.5
          : Math.max(0, Math.min(1, (seconds - st.heistStageAt) / dur));
      heists.push({ id, artwork: st.heistArt, stage: st.heistStage, progress });
    }
    if (st.paintStainUntil > seconds) {
      if (st.role === "thief" && !st.jailed) {
        stainedCount++;
        const left = Math.ceil(st.paintStainUntil - seconds);
        if (left > activeStainLeft) activeStainLeft = left;
      }
      if (viewerSeesUv || id === viewer) {
        stained.push({ id, color: st.stainColor });
      }
    }
  }

  const theftLeft = Math.max(0, Math.ceil(m.theftAlertUntil - seconds));
  const alertLeft = Math.max(theftLeft, activeStainLeft);
  const alertDuration = activeStainLeft >= theftLeft && activeStainLeft > 0 ? PAINT_STAIN_DURATION : m.theftAlertDuration;

  return {
    size: m.spec.size,
    goal: m.goal,
    duration: m.duration,
    minSimilarity: m.minSimilarity,
    swapped: swappedCount(m),
    exitOpen: m.exitOpen,
    escapePhase: m.escapePhase,
    escapeBy: m.escapeBy,
    escapeProgress:
      m.escapePhase === "loading"
        ? Math.round(Math.min(1, Math.max(0, (seconds - m.escapeAt) / TRUCK_LOAD_DURATION)) * 100)
        : m.escapePhase === "driving"
          ? Math.round(Math.min(1, Math.max(0, (seconds - m.escapeAt) / TRUCK_DRIVE_DURATION)) * 100)
          : 0,
    truckX: Math.round(m.truckX * 100) / 100,
    jailDoorOpen: m.jailDoorOpen,
    jailDoorAngle: Math.round(m.jailDoorAngle * 100) / 100,
    wcStallOpen: [...m.wcStallOpen],
    wcStallAngles: m.wcStallAngles.map((a) => Math.round(a * 100) / 100),
    occupiedSeats: [...m.roles.values()].filter((r) => r.seatId >= 0).map((r) => r.seatId),
    panicLeft: Math.max(0, Math.ceil(m.panicUntil - seconds)),
    panicDuration: PANIC_DURATION,
    winnerTeam: m.winnerTeam,
    alert: {
      location: m.lastTheftLocation,
      left: alertLeft,
      duration: alertDuration,
      stainLeft: activeStainLeft,
      stainedCount,
    },
    police,
    uvUsers,
    keyHolders,
    jailed,
    teammates,
    stained,
    painting,
    heists,
    carries: m.carries.map((c) => ({ officerId: c.officerId, thiefId: c.thiefId })),
    self: viewerRole
      ? {
          role: viewerRole.role,
          jailed: viewerRole.jailed,
          admiring: viewerRole.admiring,
          seatId: viewerRole.seatId,
          dancing: viewerRole.dancing,
          photoOpen: viewerRole.photoOpen,
          painting: viewerRole.painting,
          artifactOpen: viewerRole.artifactOpen,
          heistStage: viewerRole.heistStage,
          hasKey: viewerRole.hasKey,
          pickpocketPct: Math.round((viewerRole.pickpocketProgress / PICKPOCKET_TIME) * 100),
          uvOn: viewerRole.uvOn,
          stainLeft: Math.max(0, Math.ceil(viewerRole.paintStainUntil - seconds)),
          swapped: viewerRole.swappedCount,
          caught: viewerRole.caughtCount,
        }
      : undefined,
    artworks: m.artworks.map((a) => ({
      id: a.id,
      stolen: a.stolen,
      fakePixels: a.fakePixels,
      similarity: a.similarity,
      detected: a.detected,
    })),
    npcs,
    prints: viewerSeesUv ? m.prints.map((p) => ({ x: p.x, y: p.y, z: p.z, color: p.color })) : [],
    event: m.event,
  };
}
export type MuseumView = ReturnType<typeof museumSnapshot>;
