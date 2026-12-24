import type { GameResult, Player, RealtimeGameRules } from "@/core/game/contracts";
import { RAPIER, GRAVITY, type World } from "./physics";
import { add, v3 } from "./math";
import { parseAction, type Action } from "./actions";
import { defaultLook, type Look } from "./look";
import { cloudIsle, type Level } from "./levels/cloud-isle";
import { buildLevel, type LevelBodies } from "./levels/build";
import { driveDoor, inside, plateLoad, vec, type DollTag } from "./levels/mechanisms";
import { createRagdoll, placeRagdoll, removeRagdoll, type Ragdoll } from "./ragdoll/body";
import { createPilot, type Pilot } from "./ragdoll/pilot";
import { releaseAll } from "./ragdoll/grab";
import { steer } from "./ragdoll/control";
import { packBodies } from "./snapshot";

export type Racer = {
  id: string;
  name: string;
  seat: number;
  doll: Ragdoll;
  pilot: Pilot;
  look: Look;
  finishedAt: number | null;
  falls: number;
};

export type State = {
  matchId: string;
  world: World;
  level: Level;
  bodies: LevelBodies;
  racers: Racer[];
  time: number;
  checkpoint: number;
  door: number;
  plate: boolean;
  endedAt: number | null;
};

export type RacerView = { id: string; name: string; look: Look; fin: number | null; grip: [boolean, boolean]; falls: number; b: number[] };
export type View = {
  phase: "play" | "done";
  /** Seconds since start, rounded to 0.01 s. */
  time: number;
  checkpoint: number;
  door: number;
  plate: boolean;
  endedAt: number | null;
  racers: RacerView[];
  props: number[];
};

export type Settings = Record<string, never>;

function spawnPoint(level: Level, checkpoint: number, seat: number) {
  const cp = level.checkpoints[checkpoint];
  return { feet: add(vec(cp.spawn), v3(((seat % 4) - 1.5) * 1.1, 0.05, -Math.floor(seat / 4) * 1.2)), yaw: cp.yaw };
}

export function respawn(state: State, racer: Racer) {
  releaseAll(state.world, racer.pilot);
  const { feet, yaw } = spawnPoint(state.level, state.checkpoint, racer.seat);
  placeRagdoll(racer.doll, feet, yaw);
  racer.pilot.facing = yaw;
}

/** Host-side cleanup when a player leaves mid-match. */
export function removeRacer(state: State, id: string) {
  const racer = state.racers.find((r) => r.id === id);
  if (!racer) return;
  releaseAll(state.world, racer.pilot);
  removeRagdoll(state.world, racer.doll);
  state.racers = state.racers.filter((r) => r !== racer);
}

/** Frees the WASM world; call when the match view unmounts. */
export function disposeState(state: State) {
  state.world.free();
}

function createState(matchId: string, players: readonly Player[], level: Level = cloudIsle): State {
  const world = new RAPIER.World(v3(0, GRAVITY, 0));
  const bodies = buildLevel(world, level);
  const state: State = { matchId, world, level, bodies, racers: [], time: 0, checkpoint: 0, door: 0, plate: false, endedAt: null };
  state.racers = players.map((player) => {
    const { feet, yaw } = spawnPoint(level, 0, player.seat);
    const tag: DollTag = { player: player.id };
    return {
      id: player.id, name: player.name, seat: player.seat,
      doll: createRagdoll(world, player.seat, feet, yaw, tag),
      pilot: createPilot(yaw), look: defaultLook(player.seat), finishedAt: null, falls: 0,
    };
  });
  return state;
}

function step(state: State, dt: number) {
  const { world, level } = state;
  for (const racer of state.racers) steer(world, racer.doll, racer.pilot, dt, state.time);
  state.plate = plateLoad(world, level) >= level.plate.needMass;
  state.door = driveDoor(state.bodies.door, level, state.door, state.plate, dt);
  world.timestep = dt;
  world.step();
  state.time += dt;

  for (const racer of state.racers) {
    const pelvis = racer.doll.part("pelvis").translation();
    if (pelvis.y < level.killY) {
      racer.falls++;
      respawn(state, racer);
      continue;
    }
    for (let i = state.checkpoint + 1; i < level.checkpoints.length; i++) if (inside(level.checkpoints[i].zone, pelvis)) state.checkpoint = i;
    if (racer.finishedAt === null && inside(level.goal, pelvis)) racer.finishedAt = state.time;
  }
  level.props.forEach((spec, i) => {
    const body = state.bodies.props[i].body;
    if (body.translation().y < level.killY) {
      body.setTranslation(vec(spec.at), true);
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel(v3(), true);
      body.setAngvel(v3(), true);
    }
  });
  if (state.endedAt === null && state.racers.length > 0 && state.racers.every((r) => r.finishedAt !== null)) state.endedAt = state.time;
}

function apply(state: State, playerId: string, action: Action) {
  const racer = state.racers.find((r) => r.id === playerId);
  if (!racer) return false;
  if (action.type === "look") racer.look = action.look;
  else if (action.type === "respawn") respawn(state, racer);
  else racer.pilot.input = { mx: action.mx, mz: action.mz, yaw: action.yaw, pitch: action.pitch, left: action.l, right: action.r, jump: action.j };
  return true;
}

export function view(state: State): View {
  return {
    phase: state.endedAt === null ? "play" : "done",
    time: Math.round(state.time * 100) / 100,
    checkpoint: state.checkpoint,
    door: Math.round(state.door * 100) / 100,
    plate: state.plate,
    endedAt: state.endedAt === null ? null : Math.round(state.endedAt * 100) / 100,
    racers: state.racers.map((r) => ({
      id: r.id, name: r.name, look: r.look, falls: r.falls,
      fin: r.finishedAt === null ? null : Math.round(r.finishedAt * 100) / 100,
      grip: [r.pilot.grips.L !== null, r.pilot.grips.R !== null],
      b: packBodies(r.doll.bodies),
    })),
    props: packBodies(state.bodies.props.map((p) => p.body)),
  };
}

function result(state: State): GameResult | null {
  if (state.endedAt === null) return null;
  const order = [...state.racers].sort((a, b) => (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity));
  return {
    matchId: state.matchId,
    outcome: "completed",
    standings: order.map((r, i) => ({ playerId: r.id, rank: i + 1, score: Math.round((r.finishedAt ?? 0) * 1000), status: "finished" })),
  };
}

export const latDatRules: RealtimeGameRules<State, Action, View, Settings> = {
  mode: "realtime",
  create: ({ matchId, players }) => createState(matchId, players),
  parseAction,
  apply: (state, playerId, action) => apply(state, playerId, action),
  step: (state, dt) => step(state, dt),
  // Everyone sees the same world, so the host builds one view for all guests.
  getPlayerView: (state) => view(state),
  getResult: result,
};
