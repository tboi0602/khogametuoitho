import { hideGateKey } from "./gate-key";
import { defaultLook, HATS, OUTFITS, type Look } from "../../look";
import { qYaw, v3, type Vec } from "../../math";
import { RAPIER, npcSolidGroups, worldGroups, type RigidBody, type World } from "../../physics";
import { createRagdoll, type Ragdoll } from "../../ragdoll/body";
import { createPilot, type Pilot } from "../../ragdoll/pilot";
import type { SitPhase } from "../../ragdoll/sit-pose";
import { DEFAULT_POLICE_BONUS } from "../../mode";
import { drawOrder, museumStations } from "./mission";
import { createSecurity } from "./security";
import type { Beam } from "./uv";
import type { ActiveCarry } from "./carry";
import type { Loot } from "./loot";
import { ARTWORKS } from "./artworks";
import type { VisitorMotion } from "./npc-motion";
import {
  closestVisitorNavNode,
  DEFAULT_PAINTINGS,
  DEFAULT_POLICE,
  extendVisitorRoute,
  HEIST_TIME,
  museumNavGraph,
  type MuseumSpec,
} from "../maps/museum";
import type { Participant } from "../round";

export type MuseumRole = "police" | "thief";
export type HeistStage = "idle" | "photo" | "draw" | "takeoff" | "bag" | "hang" | "artifact-lock" | "artifact-grab";
export type EscapePhase = "none" | "loading" | "driving";

export type MuseumArtworkState = {
  id: number;
  loot: Loot | null;
  /** 256-char 16x16 palette-indexed pixel data drawn by the thief (empty until stolen). */
  fakePixels: string;
  /** 0..100 likeness score against reference painting. */
  similarity: number;
  /** Player ID of thief who forged this artwork. */
  by: string;
  /** True once a Police officer scans this fake with the UV Lamp (or inspects closely). */
  detected: boolean;
  stolenAt: number;
};

export type MuseumActorRole = {
  role: MuseumRole;
  jailed: boolean;
  admiring: number; // artwork id, or -1
  seatId: number; // MuseumSeat id, or -1
  seatPhase: "idle" | SitPhase;
  seatPhaseAt: number;
  seatFrom: Vec;
  seatFromYaw: number;
  dancing: boolean;
  photoOpen: number; // artwork id currently open in interactive PhotoCaptureModal ("photo" stage), or -1
  painting: number; // artwork id currently open in 2D PaintingStudio ("draw" stage), or -1
  artifactOpen: number; // artifact id currently open in 3-Ring Laser Security Lock Modal, or -1
  heistStage: HeistStage;
  heistArt: number;
  heistStageAt: number;
  pendingPixels: string;
  pendingSimilarity: number;
  drawer: number;
  hasKey: boolean;
  keyCooldown: number;
  /** Dwell progress (0..PICKPOCKET_TIME seconds) standing near a Police officer to pickpocket the key. */
  pickpocketProgress: number;
  uvOn: boolean;
  charge: number;
  paintStainUntil: number;
  stainColor: number;
  lastPrintAt: number;
  swappedCount: number;
  caughtCount: number;
  /** AI Police state: stepping back out of the cell after dropping a prisoner to close & lock the gate! */
  aiLockingCell: boolean;
};

// Initialize every spring before the first pose is packed for the lobby.
const restingMotion = {
  bobY: 0, bobVy: 0, leanPitch: 0, leanPitchV: 0, leanRoll: 0, leanRollV: 0,
  headYawOff: 0, headYawOffV: 0, bumpRoll: 0, bumpPitch: 0, slope: 0,
};

/** Visitors use procedural poses. AI officers use full Rapier ragdolls. */
export type MuseumNpc = VisitorMotion & {
  id: string;
  kind: "visitor" | "officer";
  /** Solid kinematic Rapier capsule collider for Visitor NPCs so players CANNOT walk through them! */
  body: RigidBody | null;
  doll: Ragdoll | null;
  pilot: Pilot | null;
  state: "walk" | "admire" | "chase";
  activity: "tour" | "art" | "bench" | "dance";
  /** Pre-planned zero-U-turn continuous route of nav node indices across ALL rooms & BOTH floors */
  route: number[];
  prevNode: number;
  nodesUntilStop: number;
  /** Private WC stall interaction sequence (approach door -> open -> enter & close -> sit -> open & exit -> close!) */
  wcStage: "none" | "to-door" | "enter" | "exit";
  /** Smooth 3-phase sit-down / hold / stand-up transition (ZERO teleporting!) */
  sitPhase: "idle" | SitPhase;
  sitElapsed: number;
  sitFrom: Vec;
  sitFromYaw: number;
  targetArt: number;
  targetSeat: number;
  timer: number;
  stuckTimer: number;
  stuckCount: number;
  lastCheckX: number;
  lastCheckY: number;
  lastCheckZ: number;
  look: Look;
  /** Extra AI officer-only fields */
  hasKey: boolean;
  keyCooldown: number;
  uvOn: boolean;
  charge: number;
  stunnedUntil: number;
  chaseId: string;
  nextArrestAt: number;
  aiLockingCell: boolean;
};

export type UvFootprint = {
  x: number;
  y: number;
  z: number;
  color: number;
  until: number;
};

export type MuseumEvent = {
  text: string;
  time: number;
  alert?: boolean;
};

/** Distinct blue officer uniform so Police stand out cleanly from NPCs & Thieves. */
export function policeUniform(base: Look): Look {
  const cap = HATS.indexOf("Nón thuyền trưởng");
  const jacket = OUTFITS.indexOf("Áo khoác");
  return {
    ...base,
    hat: cap >= 0 ? cap : 4,
    outfit: jacket >= 0 ? jacket : 3,
    shirt: 1, // crisp police blue
    pants: 3, // dark navy slacks
    cut: 6,
  };
}

/**
 * Mirrors ONLY the active Thieves' chosen skins onto 100% of ALL visitor NPCs (NO random outfits!).
 * If 1 Thief plays, every NPC wears that Thief's exact skin; if N Thieves play, NPCs distribute evenly across them!
 */
export function syncMuseumDisguises(m: MuseumState, people: readonly Participant[]) {
  const thieves = people.filter((p) => !p.away && m.roles.get(p.id)?.role === "thief");
  if (!thieves.length) return;
  const visitors = m.npcs.filter((n) => n.kind === "visitor");
  for (let i = 0; i < visitors.length; i++) {
    visitors[i].look = { ...thieves[i % thieves.length].look };
  }
}

function createVisitorBody(world: World, x: number, y: number, z: number): RigidBody {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 0.85, z));
  world.createCollider(
    RAPIER.ColliderDesc.capsule(0.42, 0.34).setFriction(0.35).setCollisionGroups(npcSolidGroups),
    body,
  );
  return body;
}

function createDoorBody(world: World, x: number, y: number, z: number, w: number, h: number, d: number): RigidBody {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z).setRotation(qYaw(0)),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setFriction(0.05).setRestitution(0)
      .setCollisionGroups(worldGroups),
    body,
  );
  return body;
}

export function newMuseum(
  world: World,
  spec: MuseumSpec,
  people: readonly Participant[],
  random: () => number,
  requestedPolice = DEFAULT_POLICE,
  requestedGoal = DEFAULT_PAINTINGS,
  requestedDuration = HEIST_TIME,
  requestedMinSimilarity = 30,
  requestedNpcs?: number,
  policeSpeedBonus = DEFAULT_POLICE_BONUS,
) {
  const active = people.filter((p) => !p.away);
  const desiredPolice = Math.max(1, Math.min(9, Math.round(requestedPolice)));
  const goal = Math.max(1, Math.min(ARTWORKS.length, Math.round(requestedGoal)));
  const duration = Math.max(30, Math.min(1800, Math.round(requestedDuration)));
  const minSimilarity = Math.max(10, Math.min(95, Math.round(requestedMinSimilarity)));
  const isLocal = active.some((p) => p.id === "dummy-1");

  const maxPlayerPolice = Math.max(1, active.length - 1);
  const playerPoliceCount = isLocal ? 1 : Math.min(desiredPolice, maxPlayerPolice);
  const policeIds = new Set<string>();

  if (isLocal) {
    const bot = active.find((p) => p.id === "dummy-1");
    if (bot) policeIds.add(bot.id);
  } else {
    const pool = [...active];
    while (policeIds.size < playerPoliceCount && pool.length > 0) {
      const idx = Math.floor(random() * pool.length);
      policeIds.add(pool.splice(idx, 1)[0].id);
    }
  }

  const roles = new Map<string, MuseumActorRole>();
  for (const p of people) {
    const isCop = policeIds.has(p.id);
    roles.set(p.id, {
      role: isCop ? "police" : "thief",
      jailed: false,
      admiring: -1,
      seatId: -1,
      seatPhase: "idle",
      seatPhaseAt: 0,
      seatFrom: [0, 0, 0],
      seatFromYaw: 0,
      dancing: false,
      photoOpen: -1,
      painting: -1,
      artifactOpen: -1,
      heistStage: "idle",
      heistArt: -1,
      heistStageAt: 0,
      pendingPixels: "",
      pendingSimilarity: 0,
      drawer: 0,
      hasKey: isCop,
      keyCooldown: 0,
      pickpocketProgress: 0,
      charge: 1,
      uvOn: false,
      paintStainUntil: 0,
      stainColor: 2,
      lastPrintAt: -10,
      swappedCount: 0,
      caughtCount: 0,
      aiLockingCell: false,
    });
  }

  // Configurable visitor NPCs (4–30, defaulting to map size), always >= thiefCount for disguises!
  // Visitor NPCs are lightweight kinematic actors (0 Rapier bodies!), scattered cleanly on `npcStarts`!
  const thiefCount = active.filter((p) => !policeIds.has(p.id)).length;
  const baseNpcs =
    typeof requestedNpcs === "number" && Number.isFinite(requestedNpcs)
      ? Math.max(4, Math.min(30, Math.round(requestedNpcs)))
      : spec.visitorCount;
  const visitorCount = Math.max(baseNpcs, thiefCount);
  const spawnPool = [...spec.npcStarts];
  for (let i = spawnPool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [spawnPool[i], spawnPool[j]] = [spawnPool[j], spawnPool[i]];
  }
  const activeThieves = active.filter((p) => !policeIds.has(p.id));
  const navGraph = museumNavGraph(spec);
  const npcs: MuseumNpc[] = Array.from({ length: visitorCount }, (_, i) => {
    const artIdx = (i * 3 + Math.floor(random() * spec.artworks.length)) % spec.artworks.length;
    const spot = spawnPool[i % spawnPool.length];
    const x = spot[0];
    const y = spot[1];
    const z = spot[2];
    const startNode = closestVisitorNavNode({ x, y, z }, spec);
    const route = [startNode, ...extendVisitorRoute(startNode, -1, spec, random)];
    const firstPt = navGraph.nodes[route[0]]?.p;
    const yaw = firstPt ? Math.atan2(firstPt.x - x, firstPt.z - z) : random() * Math.PI * 2;
    const id = `npc-${i}`;
    const body = createVisitorBody(world, x, y, z);
    const twinLook = activeThieves.length ? { ...activeThieves[i % activeThieves.length].look } : defaultLook(0);
    return {
      id,
      kind: "visitor",
      body,
      doll: null,
      pilot: null,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      yaw,
      gait: random() * Math.PI * 2,
      speed: 0,
      ...restingMotion,
      state: "walk",
      activity: "tour",
      route,
      prevNode: -1,
      nodesUntilStop: 4 + Math.floor(random() * 6),
      wcStage: "none",
      sitPhase: "idle",
      sitElapsed: 0,
      sitFrom: [x, y, z],
      sitFromYaw: yaw,
      targetArt: artIdx,
      targetSeat: -1,
      timer: 4.0 + random() * 4.5,
      stuckTimer: 0,
      stuckCount: 0,
      lastCheckX: x,
      lastCheckY: y,
      lastCheckZ: z,
      look: twinLook,
      hasKey: false,
      keyCooldown: 0,
      charge: 1,
      uvOn: false,
      stunnedUntil: 0,
      chaseId: "",
      nextArrestAt: 0,
      aiLockingCell: false,
    };
  });

  // In single-player local mode, spawn extra physics-ragdoll AI Police officers when policeCount > 1!
  const extraOfficers = isLocal ? Math.max(0, desiredPolice - policeIds.size) : 0;
  for (let i = 0; i < extraOfficers; i++) {
    const [x, y, z] = spec.policeStarts[(i + 1) % spec.policeStarts.length];
    const id = `officer-ai-${i}`;
    const yaw = Math.PI / 2;
    const doll = createRagdoll(world, (i + 8) % 10, v3(x, y + 0.05, z), yaw, { npc: id });
    const pilot = createPilot(yaw);
    npcs.push({
      id,
      kind: "officer",
      body: null,
      doll,
      pilot,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      yaw,
      gait: 0,
      speed: 0,
      ...restingMotion,
      state: "walk",
      activity: "art",
      route: [],
      prevNode: -1,
      nodesUntilStop: 99,
      wcStage: "none",
      sitPhase: "idle",
      sitElapsed: 0,
      sitFrom: [x, y, z],
      sitFromYaw: yaw,
      targetArt: (i * 3 + 1) % spec.artworks.length,
      targetSeat: -1,
      timer: 1.5,
      stuckTimer: 0,
      stuckCount: 0,
      lastCheckX: x,
      lastCheckY: y,
      lastCheckZ: z,
      look: policeUniform(defaultLook(i + 3)),
      hasKey: true,
      keyCooldown: 0,
      charge: 1,
      uvOn: i === 0,
      stunnedUntil: 0,
      chaseId: "",
      nextArrestAt: 0,
      aiLockingCell: false,
    });
  }

  // Real dynamic swinging door colliders for Prison Gate, 3 WC Stall Doors, South Exit Doors & Getaway Truck!
  const jailDoorBody = createDoorBody(world, spec.jail.barsX, 2, spec.jail.corridorZ, 0.28, 4, 2.3);
  const wcStallBodies = spec.wc.stalls.map((st) =>
    createDoorBody(world, st.doorAt.x, 1.32, st.doorAt.z, 0.18, 2.6, st.doorHalfW * 2),
  );
  const exitDoors = [-1, 1].map(side => createDoorBody(world, side * spec.exitGate.halfW / 2,
    1.78, spec.halfD - 0.04, spec.exitGate.halfW - 0.04, 3.55, 0.22));
  const truckBody = createDoorBody(world, spec.truck.x, 1.6, spec.truck.z, 7.6, 3.2, 2.9);

  const state = {
    spec,
    policeCount: desiredPolice,
    policeSprint: 1 + policeSpeedBonus / 100,
    order: drawOrder(spec, goal, random),
    stations: museumStations(spec),
    security: createSecurity(spec),
    goal,
    duration,
    minSimilarity,
    jailDoorOpen: false,
    jailDoorAngle: 0,
    jailDoorBody,
    wcStallOpen: spec.wc.stalls.map(() => false),
    wcStallAngles: spec.wc.stalls.map(() => 0),
    wcStallBodies,
    exitDoors,
    exitAngles: [0, 0],
    truckBody,
    gateKey: hideGateKey(spec, random),
    exitOpen: false,
    escapePhase: "none" as EscapePhase,
    escapeBy: "",
    escapeAt: 0,
    truckX: spec.truck.x,
    winnerTeam: "" as "" | "thieves" | "police",
    artworks: ARTWORKS.map(
      (a): MuseumArtworkState => ({
        id: a.id,
        loot: null,
        fakePixels: "",
        similarity: 100,
        by: "",
        detected: false,
        stolenAt: 0,
      }),
    ),
    roles,
    beams: new Map<string, Beam>(),
    npcs,
    carries: [] as ActiveCarry[],
    prints: [] as UvFootprint[],
    lastTheftLocation: "",
    theftAlertUntil: 0,
    theftAlertDuration: 24,
    /** Triggered when Police wrongly arrests an innocent Visitor NPC -> 14s museum-wide panic chaos! */
    panicUntil: 0,
    event: null as MuseumEvent | null,
    random,
  };
  syncMuseumDisguises(state, people);
  return state;
}

export type MuseumState = ReturnType<typeof newMuseum>;
