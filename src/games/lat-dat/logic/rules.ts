import { cloudProps } from "./cloud-snapshot";
import { driveRelays, gateId, initRelays } from "./levels/cloud-relays";
import { driveFlight } from "./levels/flight";
import { driveMachines } from "./levels/machines";
import { abyss, touchFlag } from "./levels/personal-flags";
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
import { course } from "./levels/courses";
import { accessible, driveBridge, newLatch } from "./levels/bridge";
import { validProgress, type Progress } from "./levels/progress";
import { detach, releaseAll } from "./ragdoll/grab";
import { steer } from "./ragdoll/control";
import { packBodies } from "./snapshot";

export type Racer = {
  flag:number; visited:number; shortcut:boolean;
  id: string;
  name: string;
  seat: number;
  doll: Ragdoll;
  pilot: Pilot;
  look: Look;
  finishedAt: number | null;
  falls: number;
  generation: number;
  ack: number;
};

export type State = {
  matchId: string;
  world: World;
  level: Level;
  bodies: LevelBodies;
  racers: Racer[];
  motors:Map<string,number>;
  flagRevision:number;
  secrets:number;
  absent: Map<string, Omit<Racer,"doll"|"pilot">>;
  time: number;
  checkpoint: number;
  tick: number;
  reset: number;
  latches: Record<string, ReturnType<typeof newLatch>>;
  door: number;
  plate: boolean;
  endedAt: number | null;
};

export type RacerView = { flag?:number; visited?:number; flying?:boolean; shortcut?:boolean; generation: number; ack: number; anchors: (number[] | null)[]; id: string; name: string; look: Look; fin: number | null; grip: [boolean, boolean]; falls: number; b: number[] };
export type View = {
  map: string; revision: number;
  phase: "play" | "done";
  secrets?:number;
  /** Seconds since start, rounded to 0.01 s. */
  time: number;
  checkpoint: number;
  tick: number;
  reset: number;
  latches: Record<string, ReturnType<typeof newLatch>>;
  door: number;
  plate: boolean;
  endedAt: number | null;
  racers: RacerView[];
  props: number[];
  loose?:number[];
};

export type CloudSave={secrets?:number;unlocked?:number;revision:number;run:string;members:Record<string,{flag:number;visited:number;fin:number|null}>};
export type Settings = { map?: string; resume?: Progress; recoverRun?:string; crew?:CloudSave };

function spawnPoint(level: Level, checkpoint: number, seat: number) {
  const cp = level.checkpoints[checkpoint];
  return { feet: add(vec(cp.spawn), v3(((seat % 4) - 1.5) * 1.1, 0.05, -Math.floor(seat / 4) * 1.2)), yaw: cp.yaw };
}

export function respawn(state: State, racer: Racer) {
  detach(state.world,state.racers.map(r => r.pilot),racer.doll.bodies);
  releaseAll(state.world, racer.pilot);
  const { feet, yaw } = spawnPoint(state.level, state.level.route?racer.flag:state.checkpoint, racer.seat);
  placeRagdoll(racer.doll, feet, yaw);
  racer.shortcut=false;
  racer.generation++;
  racer.pilot = createPilot(yaw);
}

/** Host-side cleanup when a player leaves mid-match. */
export function removeRacer(state: State, id: string) {
  const racer = state.racers.find((r) => r.id === id);
  if (!racer) return;
  detach(state.world,state.racers.map(r => r.pilot),racer.doll.bodies);
  releaseAll(state.world, racer.pilot);
  if(state.level.route){
    const {id,name,seat,look,flag,visited,falls,generation,finishedAt}=racer;
    state.absent.set(id,{id,name,seat,look,flag,visited,falls,generation:generation+1,finishedAt,shortcut:false,ack:0});
  }
  removeRagdoll(state.world, racer.doll);
  state.racers = state.racers.filter((r) => r !== racer);
}

export function returnRacer(state:State,id:string) {
  const member=state.absent.get(id);
  if(!member||state.endedAt!==null||state.racers.some(r=>r.id===id||r.seat===member.seat))return false;
  const {feet,yaw}=spawnPoint(state.level,member.flag,member.seat);
  state.racers.push({...member,doll:createRagdoll(state.world,member.seat,feet,yaw,{player:id}),pilot:createPilot(yaw)});
  state.racers.sort((a,b)=>a.seat-b.seat);
  state.absent.delete(id);
  state.flagRevision++;
  return true;
}

/** Frees the WASM world; call when the match view unmounts. */
export function disposeState(state: State) {
  state.world.free();
}

export function createState(matchId: string, players: readonly Player[], level: Level = cloudIsle, resume?: Progress,crew?:CloudSave): State {
  if (level.coop && players.length < 2) throw new Error("Cần ít nhất hai người chơi");
  const checkpoint = !level.route && validProgress(level,resume) ? resume.checkpoint : 0;
  const world = new RAPIER.World(v3(0, GRAVITY, 0));
  world.integrationParameters.maxCcdSubsteps = 3;
  const bodies = buildLevel(world, level);
  const state: State = { matchId, world, level, bodies, racers: [], motors:new Map(), secrets:0, flagRevision:0, absent:new Map(), time: 0, checkpoint, tick: 0, reset: 0, latches: {}, door: 0, plate: false, endedAt: null };
  for (const s of level.stations) {
    state.latches[s.id] = { ...newLatch(), locked: checkpoint >= s.unlock };
  }
  state.racers = players.map((player) => {
    const saved=level.route&&crew?.revision===level.revision?crew.members[player.id]:undefined;
    const flag=saved&&Number.isInteger(saved.flag)&&level.checkpoints[saved.flag]?saved.flag:checkpoint;
    const { feet, yaw } = spawnPoint(level, flag, player.seat);
    const tag: DollTag = { player: player.id };
    return {
      flag, visited:((saved?.visited??1)&0xfffff)|(1<<flag), shortcut:false, generation: 0, ack: 0, id: player.id, name: player.name, seat: player.seat,
      doll: createRagdoll(world, player.seat, feet, yaw, tag),
      pilot: createPilot(yaw), look: defaultLook(player.seat), finishedAt: flag===15&&Number.isFinite(saved?.fin)?saved!.fin:null, falls: 0,
    };
  });
  if(level.route){
    const saved=crew?.revision===level.revision?crew:undefined;
    state.secrets=(saved?.secrets??0)&15;
    initRelays(state,saved?.unlocked);
  }
  return state;
}

function step(state: State, dt: number) {
  const { world, level } = state;
  if (level.coop && state.racers.length < 2) return;
  state.tick++;
  if(level.route){driveRelays(state,dt);driveMachines(state,dt);driveFlight(state,dt);}
  for (const station of level.stations) driveBridge(state,station,dt);
  for (const racer of state.racers) steer(world, racer.doll, racer.pilot, dt, state.time);
  state.plate = accessible(state,level.checkpoints.length) && plateLoad(world, level) >= level.plate.needMass;
  state.door = driveDoor(state.bodies.door, level, state.door, state.plate, dt);
  world.timestep = dt;
  world.step();
  state.time += dt;

  for (const racer of state.racers) {
    const pelvis = racer.doll.part("pelvis").translation();
    if (abyss(level,pelvis)) {
      racer.falls++;
      respawn(state, racer);
      continue;
    }
    if(level.route){
      const waiting=racer.flag<16&&racer.flag%4===3&&!state.latches[gateId(Math.floor(racer.flag/4))].locked;
      if(!waiting&&touchFlag(level,racer,pelvis)){
        if(racer.flag>=16)state.secrets|=1<<(racer.flag-16);
        state.flagRevision++;
      }
    } else for (let i = state.checkpoint + 1; i < level.checkpoints.length; i++) if (accessible(state,i) && inside(level.checkpoints[i].zone, pelvis)) state.checkpoint = i;
    if (racer.finishedAt === null && (!level.route||(racer.flag===15&&state.latches[gateId(3)].locked)) && accessible(state,level.checkpoints.length) && inside(level.goal, pelvis)) racer.finishedAt = state.time;
  }
  level.props.forEach((spec, i) => {
    if(spec.wing)return;
    const body = state.bodies.props[i].body;
    const lost = level.stations.some(s => s.supply === spec.id && !state.latches[s.id].locked &&
      (body.translation().y < s.near[1] - 1 || body.translation().z > s.near[2] + 3));
    if (lost || abyss(level,body.translation()) || (level.route && body.translation().y<spec.at[1]-7 && !state.racers.some(r=>r.pilot.grips.L?.body===body||r.pilot.grips.R?.body===body))) {
      detach(world,state.racers.map(r => r.pilot),[body]);
      state.reset++;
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
  else if (action.type === "escape") detach(state.world,state.racers.map(r => r.pilot),racer.doll.bodies);
  else {
    if (action.seq !== undefined && action.seq <= racer.ack) return false;
    racer.ack = action.seq ?? racer.ack;
    racer.pilot.input = { mx: action.mx, mz: action.mz, yaw: action.yaw, pitch: action.pitch, left: action.l, right: action.r, jump: action.j };
  }
  return true;
}

export function view(state: State, compact=false): View {
  function anchorId(handle: number) {
    for (const r of state.racers) {
      const index = r.doll.bodies.findIndex(body => body.handle === handle);
      if (index >= 0) return 1 + r.seat * 16 + index;
    }
    const prop = state.bodies.props.findIndex(p => p.body.handle === handle);
    if (prop >= 0) return -(prop + 1);
    const deck = [...state.bodies.decks.values()].findIndex(body => body.handle === handle);
    return deck >= 0 ? -(state.bodies.props.length + deck + 1) : 0;
  }
  return {
    ...(state.level.route?{secrets:state.secrets}:{}),
    map: state.level.id, revision: state.level.revision, tick: state.tick, reset: state.reset,
    latches: Object.fromEntries(Object.entries(state.latches).map(([k,v]) => [k,{...v}])),
    phase: state.endedAt === null ? "play" : "done",
    time: Math.round(state.time * 100) / 100,
    checkpoint: state.checkpoint,
    door: Math.round(state.door * 100) / 100,
    plate: state.plate,
    endedAt: state.endedAt === null ? null : Math.round(state.endedAt * 100) / 100,
    racers: state.racers.map((r) => ({
      ...(state.level.route?{flag:r.flag,visited:r.visited,flying:r.pilot.flying,shortcut:r.shortcut}:{}),
      generation: r.generation, ack: r.ack,
      anchors: [r.pilot.grips.L,r.pilot.grips.R].map(g => {
        if (!g) return null;
        const a = g.joint.anchor2();
        return [anchorId(g.body.handle), ...[a.x,a.y,a.z].map(n=>Math.round(n*100))];
      }),
      id: r.id, name: r.name, look: r.look, falls: r.falls,
      fin: r.finishedAt === null ? null : Math.round(r.finishedAt * 100) / 100,
      grip: [r.pilot.grips.L !== null, r.pilot.grips.R !== null],
      b: packBodies(r.doll.bodies),
    })),
    ...(compact&&state.level.route?cloudProps(state):{props:packBodies(state.bodies.props.map(p=>p.body))}),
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
  create: ({ matchId, players, settings }) => createState(matchId, players, course(settings.map), settings.resume,settings.crew),
  parseAction,
  apply: (state, playerId, action) => apply(state, playerId, action),
  step: (state, dt) => step(state, dt),
  // Everyone sees the same world, so the host builds one view for all guests.
  getPlayerView: (state) => view(state,true),
  getResult: result,
};
