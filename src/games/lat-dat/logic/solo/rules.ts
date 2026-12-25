import type { CreateContext, GameResult, RealtimeGameRules } from "@/core/game/contracts";
import { soloConfig, type SoloConfig } from "../mode";
import { steer } from "../ragdoll/control";
import { detach } from "../ragdoll/grab";
import { MAX_PLAYERS } from "../physics";
import { arenaFor } from "./build-arena";
import { parseSoloAction, type SoloAction } from "./actions";
import { lineup, newRound, resolveRound } from "./round";
import { soloView, type SoloView } from "./snapshot";
import { pushed } from "./health";
import { acquire, hands, launch, updateWeapons } from "./handling";
import { beforeContact, resolveHits } from "./combat";
import { removeLostWeapons } from "./spawner";
import { breakCovers } from "./display-case";
import { jumpPads, moveBridges } from "./platforms";

function create({ players, matchId, settings, random }: CreateContext<SoloConfig>) {
  if (players.length < 2 || players.length > MAX_PLAYERS) throw new Error("SOLO cần 2–10 người");
  const { map, maxHp, target } = soloConfig(settings);
  const arena = arenaFor(map, players.length);
  const people = lineup(players);
  return { arena, people, random, matchId, tick: 0, round: 1, game: newRound(arena, people, maxHp, random, target) };
}
export type SoloState = ReturnType<typeof create>;

function apply(s: SoloState, id: string, a: SoloAction) {
  if (a.round !== s.round || s.game.phase === "done") return false;
  const person = s.people.find((p) => p.id === id);
  if (!person || person.away) return false;
  if (a.type === "look") {
    person.look = a.look;
    return true;
  }
  if (a.type === "ready") {
    person.ready = true;
    return true;
  }
  const r = s.game,
    f = r.fighters.find((f) => f.person === person);
  if (!f || f.out || r.phase !== "fight" || r.seconds < f.health.stunnedUntil) return false;
  if (a.type === "escape") {
    detach(
      r.world,
      r.fighters.map((p) => p.pilot),
      f.doll.bodies,
    );
    return true;
  }
  if (!a.seq || a.seq <= f.ack) return false;
  f.ack = a.seq;
  if (a.type === "throw") {
    launch(r, f);
    return true;
  }
  f.pilot.input = { mx: a.mx, mz: a.mz, yaw: a.yaw, pitch: a.pitch, jump: a.j, left: a.l, right: a.r };
  return true;
}

function step(s: SoloState, dt: number) {
  const r = s.game;
  s.tick++;
  if (r.phase === "done") return;
  if (r.phase === "result" || r.phase === "waiting") {
    r.remaining = Math.max(0, r.remaining - dt);
    if (r.remaining > 1e-6) return;
    if (s.people.filter((p) => !p.away).length < 2) {
      r.phase = "waiting";
      return;
    }
    r.world.free();
    s.round++;
    s.game = newRound(s.arena, s.people, r.maxHp, s.random, r.target);
    return;
  }
  if (r.phase === "loading" || r.phase === "countdown") {
    const present = s.people.filter((p) => !p.away);
    if (present.length < 2 || present.some((p) => !p.ready)) {
      r.phase = "loading";
      return;
    }
    if (r.fighters.length !== present.length || present.some((p) => !r.fighters.some((f) => f.person === p))) {
      r.world.free();
      s.game = newRound(s.arena, s.people, r.maxHp, s.random, r.target);
      return;
    }
    if (r.phase === "loading") {
      r.phase = "countdown";
      r.remaining = 3;
    }
    r.remaining = Math.max(0, r.remaining - dt);
    if (r.remaining < 1e-6) {
      r.phase = "fight";
    }
    return;
  }
  const alive = r.fighters.filter((f) => !f.out);
  for (const f of alive) {
    if (r.seconds < f.health.stunnedUntil) continue;
    for (const side of hands) acquire(r, f, side);
    steer(r.world, f.doll, f.pilot, dt, r.seconds);
    for (const grip of [f.pilot.grips.L, f.pilot.grips.R]) {
      if (!grip || grip.carried) continue;
      const victim = alive.find((other) => other.doll.bodies.includes(grip.body));
      if (victim) pushed(victim.health, f.person.id, r.seconds);
    }
  }
  moveBridges(r.bridges, r.seconds + dt);
  if (r.pads.length) jumpPads(r, r.pads);
  updateWeapons(r, dt);
  const before = beforeContact(r);
  r.world.timestep = dt;
  r.world.step();
  r.seconds += dt;
  resolveHits(r, before);
  breakCovers(r, before);
  resolveRound(r, s.arena.killY, dt);
  updateWeapons(r, 0);
  removeLostWeapons(r, s.arena.killY);
}

function result(s: SoloState): GameResult | null {
  if (s.game.phase !== "done") return null;
  return {
    matchId: s.matchId,
    outcome: "completed",
    standings: s.people.map((p) => ({
      playerId: p.id,
      rank: 1 + s.people.filter((other) => other.wins > p.wins).length,
      score: p.wins,
      status: "finished",
    })),
  };
}

export const soloRules: RealtimeGameRules<SoloState, SoloAction, SoloView, SoloConfig> = {
  mode: "realtime",
  create,
  apply,
  step,
  parseAction: parseSoloAction,
  getPlayerView: soloView,
  getResult: result,
};
