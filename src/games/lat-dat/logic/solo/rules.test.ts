import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { soloRules, type SoloState } from "./rules";
import { markAway } from "./round";
import { damage } from "./health";
import { healthOptions, type SoloConfig } from "../mode";

beforeAll(() => initPhysics());
let s: SoloState;
let allocated = false;
afterEach(() => {
  if (allocated) s.game.world.free();
  allocated = false;
});
function start(n = 2, maxHp: SoloConfig["maxHp"] = 100, target = 3) {
  s = soloRules.create({
    matchId: "duel",
    settings: { mode: "solo", target, maxHp, map: "sky-ruins" },
    random: () => 0.42,
    players: Array.from({ length: n }, (_, seat) => ({ id: "p" + seat, name: "Bạn " + seat, seat })),
  });
  allocated = true;
  for (const p of s.people) soloRules.apply(s, p.id, { type: "ready", round: 1 }, 0);
  advance(180);
  expect(s.game.phase).toBe("fight");
}
function advance(steps = 1) {
  for (let i = 0; i < steps; i++) soloRules.step(s, 1 / 60, i);
}
function fall(index: number) {
  for (const body of s.game.fighters[index].doll.bodies) {
    const p = body.translation();
    body.setTranslation(v3(p.x, p.y - 12, p.z), true);
  }
}
it("eliminates at full health and keeps a disconnected fighter vulnerable", () => {
  start(4);
  markAway(s.game, s.people, ["p2", "p3"]);
  advance(60);
  expect(s.game.fighters.every((f) => !f.out)).toBe(true);
  damage(s.game.fighters[2].health, 100, 1);
  fall(1);
  advance();
  markAway(s.game, s.people, []);
  expect(s.game.fighters[1]).toMatchObject({ health: { hp: 100 }, out: { cause: "fall" } });
  expect(s.game.fighters[2].out?.cause).toBe("damage");
  expect(s.game.fighters[3].out).toBeNull();
  expect(s.game.phase).toBe("fight");
  expect(soloRules.parseAction({ type: "respawn", round: 1 })).toBeNull();
});
it("awards exactly three wins, ignores stale actions and replays a simultaneous KO at 2–2", () => {
  start();
  for (const loser of [0, 1, 0, 1]) {
    fall(loser);
    advance();
    expect(s.game.phase).toBe("result");
    advance(421);
    expect(s.game.phase).toBe("fight");
  }
  expect(soloRules.apply(s, "p1", { type: "escape", round: 1 }, 0)).toBe(false);
  fall(0);
  fall(1);
  advance();
  expect(s.game.winner).toBe("");
  expect(s.people.map((p) => p.wins)).toEqual([2, 2]);
  advance(421);
  expect(s.game.number).toBe(5);
  expect(s.round).toBe(6);
  fall(1);
  advance(10);
  expect(soloRules.getResult(s)?.standings[0]).toMatchObject({ score: 3, rank: 1 });
  expect(s.game.phase).toBe("done");
});
it("waits for an opponent instead of awarding free wins between rounds", () => {
  start();
  markAway(s.game, s.people, ["p1"]);
  fall(1);
  advance(490);
  expect(s.game.phase).toBe("waiting");
  markAway(s.game, s.people, []);
  advance(181);
  expect(s.game.phase).toBe("fight");
  expect(s.people[0].wins).toBe(1);
});

it.each(healthOptions)("restores %i HP and restocks only in the next round", (maxHp) => {
  start(2, maxHp);
  const r = s.game;
  r.racks[0].kind = null;
  damage(r.fighters[0].health, 42, 1);
  advance(30);
  const view = soloRules.getPlayerView(s, "p0");
  expect(view.maxHp).toBe(maxHp);
  expect(view.fighters[0].hp).toBe(maxHp - 42);
  expect(view.racks[0]).toBe(-1);
  fall(1);
  advance(422);
  expect(s.game.phase).toBe("fight");
  expect(s.game.fighters[0].health.hp).toBe(maxHp);
  expect(s.game.racks[0].kind).not.toBeNull();
});

it("refuses local, empty and oversized SOLO rosters", () => {
  for (const n of [0, 1, 11]) expect(() => start(n)).toThrow(/2–10/);
});

it("credits a push once, counts unassisted falls as deaths and keeps the totals through a draw", () => {
  start(3);
  const [a, b, c] = s.people;
  const victim = s.game.fighters[1];
  victim.health.lastPush = a.id;
  victim.health.pushedAt = s.game.seconds;
  fall(1);
  advance(4);
  expect(a).toMatchObject({ kills: 1, deaths: 0 });
  expect(b).toMatchObject({ kills: 0, deaths: 1 });
  fall(0);
  fall(2);
  advance();
  expect(s.game.winner).toBe("");
  expect(a).toMatchObject({ kills: 1, deaths: 1, wins: 0 });
  expect(c).toMatchObject({ kills: 0, deaths: 1 });
  advance(421);
  expect(soloRules.getPlayerView(s, a.id).scores).toMatchObject([
    { kills: 1, deaths: 1 },
    { kills: 0, deaths: 1 },
    { kills: 0, deaths: 1 },
  ]);
});

it.each([1, 5, 10])("plays to %i wins independently of the kill count", (target) => {
  start(2, 100, target);
  for (let i = 1; i <= target; i++) {
    fall(1);
    advance();
    expect(s.people[0]).toMatchObject({ wins: i, kills: 0 });
    expect(s.game.target).toBe(target);
    if (i < target) {
      expect(s.game.phase).toBe("result");
      advance(421);
    }
  }
  expect(s.game.phase).toBe("done");
});
