import type { CreateContext, GameResult, RealtimeGameRules } from "@/core/game/contracts";
import { soloConfig, type SoloConfig } from "../mode";
import { dampTwist } from "../ragdoll/twist";
import { steer } from "../ragdoll/control";
import { clearBrokenStruggles, pressEscape } from "./escape";
import { MAX_PLAYERS } from "../physics";
import { arenaFor } from "./build-arena";
import { parseSoloAction, type SoloAction } from "./actions";
import { canPlay, lineup, newRound, resolveRound } from "./round";
import { soloView, type SoloView } from "./snapshot";
import { pushed } from "./health";
import { acquire, hands, latest, launch, updateWeapons } from "./handling";
import { heldPassenger, shove } from "./train-combat";
import { beforeContact, resolveHits } from "./combat";
import { stepExplosives } from "./explosives";
import { removeLostWeapons } from "./spawner";
import { breakCovers } from "./display-case";
import { jumpPads, moveBridges } from "./platforms";
import { harvestRank, orchardAction, prepareOrchard } from "./orchard/match";
import { moveCoopDoors } from "./orchard/coop";
import { dropFruit, guardFor } from "./orchard/harvest";
import { museumAction, museumRank, prepareMuseum, prepareMuseumNpcs } from "./museum/simulation";
import { syncMuseumDisguises } from "./museum/state";
import { prepareBombTag } from "./bomb/simulation";

function create({ players, matchId, settings, random }: CreateContext<SoloConfig>) {
  if (players.length < 2 || players.length > MAX_PLAYERS) throw new Error("SOLO cần 2–10 người");
  const { map, maxHp, target, policeCount, policeSpeedBonus, paintings, heistDuration, minSimilarity, npcCount, museumSize, orchard, bomb, train } =
    soloConfig(settings);
  const arena = arenaFor(map, players.length, orchard, museumSize, bomb?.size, train);
  const people = lineup(players);
  return {
    arena,
    people,
    random,
    matchId,
    tick: 0,
    round: 1,
    game: newRound(arena, people, maxHp, random, target, policeCount, paintings, heistDuration, minSimilarity, npcCount, bomb, policeSpeedBonus),
  };
}
export type SoloState = ReturnType<typeof create>;

function apply(s: SoloState, id: string, a: SoloAction) {
  if (a.round !== s.round) return false;
  const person = s.people.find((p) => p.id === id);
  if (!person || person.away) return false;
  if (a.type === "look") {
    person.look = a.look;
    if (s.game.museum) syncMuseumDisguises(s.game.museum, s.people);
    return true;
  }
  if (a.type === "ready") {
    person.ready = true;
    return true;
  }
  const r = s.game,
    f = r.fighters.find((f) => f.person === person);
  if (!f || f.out || !canPlay(r.phase)) return false;
  if (r.museum && a.type === "heistCancel") {
    museumAction(r, r.museum, f, a);
    return true;
  }
  if (r.seconds < f.health.stunnedUntil) return false;
  if (
    r.museum &&
    (a.type === "admire" ||
      a.type === "uvToggle" ||
      a.type === "heistStart" ||
      a.type === "heistPhotoDone" ||
      a.type === "heistPaste" ||
      a.type === "artifactDone" ||
      a.type === "artifactTrip" ||
      a.type === "truckLoad" ||
      a.type === "snatchBag" ||
      a.type === "bagAction" ||
      a.type === "powerCut" ||
      a.type === "search" || a.type === "nextDrawer" || a.type === "unlockGate" ||
      a.type === "doorToggle" ||
      a.type === "roomAction")
  ) {
    museumAction(r, r.museum, f, a);
    return true;
  }
  if (a.type === "escape") {
    if (pressEscape(r, f)) return true;
    if (r.orchard) orchardAction(r, r.orchard, f, a.type);
    else if (r.museum) museumAction(r, r.museum, f, a);
    else return false;
    return true;
  }
  if (a.type !== "input" && a.type !== "throw" && a.type !== "struggle") return false;
  if (!a.seq || a.seq <= f.ack) return false;
  f.ack = a.seq;
  // A late escape press must never activate a trap or another contextual E action.
  if (a.type === "struggle") return pressEscape(r, f);
  if (a.type === "throw") {
    if (r.orchard) orchardAction(r, r.orchard, f, a.type);
    else if (r.museum) museumAction(r, r.museum, f, a);
    else if (r.train && (heldPassenger(r, f) || !latest(r, f))) shove(r, f);
    else launch(r, f);
    return true;
  }
  if (r.orchard) {
    if(a.l && !f.pilot.input.left) dropFruit(r,r.orchard,f,0);
    if(a.r && !f.pilot.input.right) dropFruit(r,r.orchard,f,1);
  }
  // Two input packets can arrive together. Keep a quick release for the next pull-up step.
  if (!a.l && !a.r && f.pilot.climb?.phase === "pull") f.pilot.climb.released = true;
  f.pilot.input = { mx: a.mx, mz: a.mz, yaw: a.yaw, pitch: a.pitch, jump: a.j, left: a.l, right: a.r, sprint: !!a.s, crouch: !!a.c };
  return true;
}

function step(s: SoloState, dt: number) {
  const r = s.game;
  s.tick++;
  if (r.phase === "waiting") {
    r.remaining = Math.max(0, r.remaining - dt);
    if (r.remaining > 1e-6) return;
    if (s.people.filter((p) => !p.away).length < 2) return;
    r.world.free();
    s.round++;
    s.game = newRound(
      s.arena,
      s.people,
      r.maxHp,
      s.random,
      r.target,
      r.policeCount,
      r.paintings,
      r.heistDuration,
      r.minSimilarity,
      r.npcCount,
      r.bombConfig,
      r.policeSpeedBonus,
    );
    return;
  }
  if (r.phase === "result" || r.phase === "done") {
    r.remaining = Math.max(0, r.remaining - dt);
    if (r.remaining <= 1e-6) {
      if (r.phase === "done") {
        for (const p of s.people) {
          p.wins = 0;
          p.points = 0;
          p.kills = 0;
          p.deaths = 0;
        }
      }
      if (s.people.filter((p) => !p.away).length < 2) {
        r.phase = "waiting";
        return;
      }
      r.world.free();
      s.round++;
      s.game = newRound(
      s.arena,
      s.people,
      r.maxHp,
      s.random,
      r.target,
      r.policeCount,
      r.paintings,
      r.heistDuration,
      r.minSimilarity,
      r.npcCount,
      r.bombConfig,
      r.policeSpeedBonus,
    );
      return;
    }
    // Keep simulation and controls live while the final scores are displayed.
  }
  if (r.phase === "loading" || r.phase === "countdown") {
    const present = s.people.filter((p) => !p.away);
    // Online matches start immediately as soon as the room host (seat 0) clicks Start — no waiting for guests!
    const host = present.find((p) => p.seat === 0) ?? present[0];
    if (present.length < 2 || !host?.ready) {
      r.phase = "loading";
      return;
    }
    if (r.fighters.length !== present.length || present.some((p) => !r.fighters.some((f) => f.person === p))) {
      r.world.free();
      s.game = newRound(
      s.arena,
      s.people,
      r.maxHp,
      s.random,
      r.target,
      r.policeCount,
      r.paintings,
      r.heistDuration,
      r.minSimilarity,
      r.npcCount,
      r.bombConfig,
      r.policeSpeedBonus,
    );
      return;
    }
    if (r.phase === "loading") {
      r.phase = "countdown";
      r.remaining = r.museum ? 1 : 3;
    }
    r.remaining = Math.max(0, r.remaining - dt);
    if (r.remaining < 1e-6) {
      r.phase = "fight";
    }
    return;
  }
  const alive = r.fighters.filter((f) => !f.out);
  if (r.orchard) moveCoopDoors(r, r.orchard.coop, dt);
  for (const f of alive) {
    if (r.seconds < f.health.stunnedUntil) {
      dampTwist(f.doll, dt);
      continue;
    }
    if (r.orchard) prepareOrchard(r, r.orchard, f);
    else if (r.museum) prepareMuseum(r, r.museum, f);
    else {
      if (r.bombTag) prepareBombTag(r, r.bombTag, f);
      for (const side of hands) acquire(r, f, side);
    }
    steer(r.world, f.doll, f.pilot, dt, r.seconds);
    for (const grip of [f.pilot.grips.L, f.pilot.grips.R]) {
      if (!grip || grip.carried) continue;
      const victim = alive.find((other) => other.doll.bodies.includes(grip.body));
      if (victim) pushed(victim.health, f.person.id, r.seconds);
    }
  }
  if (r.museum) prepareMuseumNpcs(r, r.museum, dt);
  moveBridges(r.bridges, r.seconds + dt);
  if (r.pads.length) jumpPads(r, r.pads);
  updateWeapons(r, dt);
  const before = beforeContact(r);
  r.world.timestep = dt;
  r.world.step();
  r.seconds += dt;
  resolveHits(r, before);
  if (!r.train && !r.orchard && !r.museum && !r.bombTag) {
    breakCovers(r, before);
    stepExplosives(r, before);
  }
  resolveRound(r, s.arena.killY, dt, s.random);
  clearBrokenStruggles(r);
  updateWeapons(r, 0);
  removeLostWeapons(r, s.arena.killY);
}

function result(s: SoloState): GameResult | null {
  if (s.game.phase !== "done") return null;
  const g = s.game.orchard;
  const m = s.game.museum;
  const score = (p: SoloState["people"][number]) =>
    m
      ? (m.roles.get(p.id)?.swappedCount ?? 0) + (m.roles.get(p.id)?.caughtCount ?? 0)
      : g
        ? guardFor(g, p.id)
          ? 0
          : g.score
        : s.game.train
          ? (s.game.train.points.get(p.id) ?? 0)
          : s.game.bombTag
            ? p.points
            : p.wins;
  const rankValue = (p: SoloState["people"][number]) => m ? museumRank(m, p.id) : score(p);
  return {
    matchId: s.matchId,
    outcome: "completed",
    standings: s.people.map((p) => ({
      playerId: p.id,
      rank: g ? harvestRank(g,p.id) : 1 + s.people.filter((other) => rankValue(other) > rankValue(p)).length,
      score: score(p),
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
