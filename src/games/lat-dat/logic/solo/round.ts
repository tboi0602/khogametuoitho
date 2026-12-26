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

export type Participant = Player & {
  look: Look;
  wins: number;
  kills: number;
  deaths: number;
  ready: boolean;
  away: boolean;
};
export type Elimination = { cause: "fall" | "damage" | "furnace"; by: string; weapon?: string; at?: number };
export type Fighter = {
  person: Participant;
  doll: Ragdoll;
  pilot: Pilot;
  health: Health;
  yaw: number;
  out: Elimination | null;
  ack: number;
  fatal?: Elimination;
};
export type Phase = "loading" | "countdown" | "fight" | "result" | "waiting" | "done";

export function lineup(players: readonly Player[]): Participant[] {
  return players.map((p) => ({
    ...p,
    look: defaultLook(p.seat),
    wins: 0,
    kills: 0,
    deaths: 0,
    ready: false,
    away: false,
  }));
}

export function newRound(arena: Arena, people: Participant[], maxHp: number, random: () => number, target = 3) {
  if (arena.id === "coal-express") maxHp = 0;
  const bridges: Bridge[] = [];
  const world = buildArena(arena, bridges);
  const pads = arena.pieces.filter((p) => p.kind === "pad");
  const fighters = people
    .filter((p) => !p.away)
    .map((person, i): Fighter => {
      const [x, y, z] = arena.starts[i];
      const yaw = arena.id === "coal-express" ? Math.PI : Math.atan2(-x, -z);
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
  const train = arena.id === "coal-express" ? newJourney(world) : null;
  const weapons: Weapon[] = train ? initialCoal(world) : [];
  return {
    world,
    train,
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
  }
}

// Resolve the whole physics tick before scoring. A simultaneous final KO is a draw.
export function resolveRound(r: Round, killY: number, dt: number) {
  if (r.phase !== "fight") return;
  const active = r.fighters.filter((f) => !f.out);
  for (const f of active) {
    if (ringOut(f, killY, r.seconds, dt)) f.out = { cause: "fall", by: f.health.lastPush };
    else if (r.train && insideFurnace(f.doll.part("pelvis").translation(), FIREBOX.danger))
      f.out = { cause: "furnace", by: f.health.lastPush };
    else if (!r.train && f.health.hp <= 0) f.out = f.fatal ?? { cause: "damage", by: "" };
  }
  for (const f of active)
    if (f.out) {
      f.out.at = r.seconds;
      f.person.deaths++;
      const attacker = r.fighters.find((other) => other.person.id === f.out?.by);
      if (attacker && attacker !== f) attacker.person.kills++;
      detach(
        r.world,
        active.map((o) => o.pilot),
        f.doll.bodies,
      );
      releaseAll(r.world, f.pilot);
      removeRagdoll(r.world, f.doll);
    }
  if (r.train) return stepJourney(r);
  const alive = active.filter((f) => !f.out);
  if (alive.length > 1) return;
  const winner = alive[0]?.person;
  r.winner = winner?.id ?? "";
  if (winner) winner.wins++;
  r.phase = winner?.wins === r.target ? "done" : "result";
  r.remaining = 5;
}
