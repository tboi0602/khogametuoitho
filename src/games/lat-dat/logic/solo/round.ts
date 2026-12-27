import type { Player } from "@/core/game/contracts";
import type { Arena } from "./maps/arena";
import { v3 } from "../math";
import { defaultLook, type Look } from "../look";
import { createRagdoll, removeRagdoll, type Ragdoll } from "../ragdoll/body";
import { createPilot, idleInput, type Pilot } from "../ragdoll/pilot";
import { detach, releaseAll } from "../ragdoll/grab";
import { buildArena } from "./build-arena";
import { newHealth, type Health } from "./health";
import { ringOut } from "./ring-out";
import type { Weapon } from "./handling";
import type { HitEffect } from "./combat";
import { stockRacks } from "./spawner";
import type { Bridge } from "./platforms";
import { FIREBOX, insideFurnace } from "./maps/train";
import { newJourney, stepJourney } from "./train-race";
import { initialCoal } from "./coal-stock";
import { GUARD_STARTS } from "./maps/orchard";
import { guardBoundary } from "./orchard/boundary";
import { newOrchard } from "./orchard/harvest";
import { finishOrchardStep, inspectOrchard } from "./orchard/match";
import { DEFAULT_PAINTINGS, DEFAULT_POLICE, DEFAULT_SPEC, HEIST_TIME } from "./maps/museum";
import { newMuseum } from "./museum/state";
import { stepMuseum } from "./museum/simulation";
import { bombSettings, type BombSettings } from "../mode";
import { mineStarts } from "./maps/bomb-tag";
import { initialThrowables } from "./bomb/throwables";
import { newBombTag } from "./bomb/state";
import { stepBombTag } from "./bomb/simulation";

export type Participant = Player & {
  look: Look;
  wins: number;
  points: number;
  kills: number;
  deaths: number;
  ready: boolean;
  away: boolean;
};
export type Elimination = { cause: "fall" | "damage" | "furnace" | "caught" | "bomb"; by: string; weapon?: string; at?: number; cell?: number };
export type Fighter = {
  person: Participant;
  doll: Ragdoll;
  pilot: Pilot;
  health: Health;
  yaw: number;
  out: Elimination | null;
  ack: number;
  struggle?: { count: number; last: number };
  fatal?: Elimination;
};
export type Phase = "loading" | "countdown" | "fight" | "result" | "waiting" | "done";
export const canPlay = (phase: Phase) => phase === "fight" || phase === "result" || phase === "done";

export function lineup(players: readonly Player[]): Participant[] {
  return players.map((p) => ({
    ...p,
    look: defaultLook(p.seat),
    wins: 0,
    points: 0,
    kills: 0,
    deaths: 0,
    ready: false,
    away: false,
  }));
}

export function newRound(
  arena: Arena,
  people: Participant[],
  maxHp: number,
  random: () => number,
  target = 3,
  policeCount = DEFAULT_POLICE,
  paintings = DEFAULT_PAINTINGS,
  heistDuration = HEIST_TIME,
  minSimilarity = 30,
  npcCount?: number,
  bombConfig?: BombSettings,
) {
  const bridges: Bridge[] = [];
  const world = buildArena(arena, bridges);
  const orchard = arena.id === "mango-orchard" ? newOrchard(people, random, arena.garden!, world) : null;
  if(orchard)guardBoundary(world, orchard, people);
  const mSpec = arena.museum ?? DEFAULT_SPEC;
  const museum =
    arena.id === "museum-heist"
      ? newMuseum(world, mSpec, people, random, policeCount, paintings, heistDuration, minSimilarity, npcCount)
      : null;
  const resolvedBomb = bombSettings(bombConfig);
  const roundNumber = 1 + people.reduce((sum, person) => sum + person.wins, 0);
  const bombTag =
    arena.id === "bomb-tag" && arena.bombMine
      ? newBombTag(world, arena.bombMine, resolvedBomb, roundNumber)
      : null;
  if (arena.id === "coal-express" || orchard || museum || bombTag) maxHp = 0;
  // Shuffle museum spawns every round so Police and Thieves appear at random rooms/floors instead of fixed spots!
  const shuffledPolice = museum ? [...mSpec.policeStarts] : [];
  const shuffledThieves = museum ? [...mSpec.thiefStarts] : [];
  if (museum) {
    for (let i = shuffledPolice.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffledPolice[i], shuffledPolice[j]] = [shuffledPolice[j], shuffledPolice[i]];
    }
    for (let i = shuffledThieves.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffledThieves[i], shuffledThieves[j]] = [shuffledThieves[j], shuffledThieves[i]];
    }
  }
  let thief = 0;
  let officer = 0;
  const pads = arena.pieces.filter((p) => p.kind === "pad");
  const starts = bombTag && (bombTag.currentHalf < bombTag.spec.half || people.some(p => p.away))
    ? mineStarts(arena.pieces, people.filter(p => !p.away).length, bombTag.currentHalf)
    : arena.starts;
  const fighters = people
    .filter((p) => !p.away)
    .map((person, i): Fighter => {
      const guarding = orchard?.guards.some(k=>k.id===person.id);
      const isPolice = museum?.roles.get(person.id)?.role === "police";
      const [x, y, z] = museum
        ? isPolice
          ? shuffledPolice[officer++ % shuffledPolice.length]
          : shuffledThieves[thief++ % shuffledThieves.length]
        : guarding
          ? GUARD_STARTS[officer++]
          : starts[orchard ? thief++ : i];
      const yaw = museum
        ? Math.PI
        : guarding
          ? 0
          : arena.id === "coal-express" || orchard
            ? Math.PI
            : Math.atan2(-x, -z);
      return {
        person,
        yaw,
        health: newHealth(maxHp),
        ack: 0,
        out: null,
        doll: createRagdoll(world, person.seat, v3(x, y + 0.05, z), yaw, { player: person.id }),
        pilot: createPilot(yaw),
      };
    });
  const train = arena.id === "coal-express" ? newJourney(world, arena.journey) : null;
  const weapons: Weapon[] = train ? initialCoal(world) : bombTag ? initialThrowables(world, bombTag, starts) : [];
  return {
    world,
    train,
    orchard,
    museum,
    bombTag,
    bombConfig: resolvedBomb,
    policeCount,
    paintings,
    heistDuration,
    minSimilarity,
    npcCount,
    // A draw repeats the displayed round, but old network commands still expire.
    number: 1 + people.reduce((sum, person) => sum + person.wins, 0),
    fighters,
    bridges,
    pads,
    weapons,
    pickOrder: 0,
    hits: [] as HitEffect[],
    hitId: 0,
    nextId: weapons.length,
    racks: stockRacks(arena, random, world),
    maxHp,
    target,
    seconds: 0,
    remaining: 0,
    winner: "",
    phase: "loading" as Phase,
  };
}
export type Round = ReturnType<typeof newRound>;

export function markAway(round: Round, people: Participant[], ids: readonly string[]) {
  for (const p of people) {
    const away = ids.includes(p.id);
    if (away === p.away) continue;
    p.away = away;
    const f = round.fighters.find((f) => f.person === p);
    if (!f || f.out) continue;
    f.pilot.input = idleInput(f.pilot.facing);
    releaseAll(round.world, f.pilot);
    f.ack = 0;
    f.struggle = undefined;
  }
}

// Resolve the whole physics tick before scoring. A simultaneous final KO is a draw.
export function resolveRound(r: Round, killY: number, dt: number, random: () => number = Math.random) {
  const scoring = r.phase === "fight";
  if (!scoring && !(r.phase === "done" && (r.train || r.orchard))) return;
  if (r.museum) {
    stepMuseum(r, r.museum, dt);
    return;
  }
  if (r.bombTag) {
    stepBombTag(r, r.bombTag, dt, random);
    return;
  }
  const active = r.fighters.filter((f) => !f.out);
  if (r.orchard) inspectOrchard(r, r.orchard, dt);
  for (const f of active) {
    if (ringOut(f, killY, r.seconds, dt)) f.out = { cause: "fall", by: f.health.lastPush };
    else if (r.train && insideFurnace(f.doll.part("pelvis").translation(), FIREBOX.danger))
      f.out = { cause: "furnace", by: f.health.lastPush };
    else if (!r.train && !r.orchard && f.health.hp <= 0) f.out = f.fatal ?? { cause: "damage", by: "" };
  }
  for (const f of active)
    if (f.out) {
      f.out.at = r.seconds;
      if (scoring) {
        f.person.deaths++;
        const attacker = r.fighters.find((other) => other.person.id === f.out?.by);
        if (attacker && attacker !== f) attacker.person.kills++;
      }
      detach(
        r.world,
        active.map((o) => o.pilot),
        f.doll.bodies,
      );
      releaseAll(r.world, f.pilot);
      removeRagdoll(r.world, f.doll);
    }
  if (r.train) return stepJourney(r);
  if (r.orchard) return finishOrchardStep(r, r.orchard);
  const alive = active.filter((f) => !f.out);
  if (alive.length > 1) return;
  const winner = alive[0]?.person;
  r.winner = winner?.id ?? "";
  if (winner) winner.wins++;
  r.phase = winner?.wins === r.target ? "done" : "result";
  r.remaining = 5;
}
