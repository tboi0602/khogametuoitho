import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { qMul, qYaw, v3 } from "../math";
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
it("awards exactly three wins, keeps players moving for 5s, and auto-restarts after a match win", () => {
  start();
  for (const loser of [0, 1, 0, 1]) {
    fall(loser);
    advance();
    expect(s.game.phase).toBe("result");
    const winner = s.game.fighters[1 - loser];
    const startZ = winner.doll.part("pelvis").translation().z;
    expect(
      soloRules.apply(
        s,
        winner.person.id,
        { type: "input", seq: 1, round: s.round, mx: 0, mz: 1, yaw: 0, pitch: 0, l: false, r: false, j: false },
        0,
      ),
    ).toBe(true);
    advance(30);
    expect(winner.doll.part("pelvis").translation().z).toBeGreaterThan(startZ + 0.15);
    advance(451);
    expect(s.game.phase).toBe("fight");
  }
  expect(soloRules.apply(s, "p1", { type: "escape", round: 1 }, 0)).toBe(false);
  fall(0);
  fall(1);
  advance();
  expect(s.game.winner).toBe("");
  expect(s.people.map((p) => p.wins)).toEqual([2, 2]);
  advance(481);
  expect(s.game.number).toBe(5);
  expect(s.round).toBe(6);
  fall(1);
  advance(10);
  expect(soloRules.getResult(s)?.standings[0]).toMatchObject({ score: 3, rank: 1 });
  expect(s.game.phase).toBe("done");
  // After 5 seconds of free movement, the match restarts automatically without pausing.
  advance(471);
  expect(s.game.phase).toBe("fight");
  expect(s.people.map((p) => p.wins)).toEqual([0, 0]);
});
it("waits for an opponent instead of awarding free wins between rounds", () => {
  start();
  markAway(s.game, s.people, ["p1"]);
  fall(1);
  advance(550);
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
  advance(482);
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
  advance(481);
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
      advance(481);
    }
  }
  expect(s.game.phase).toBe("done");
});

it("keeps the neck stop active while a stunned fighter cannot steer", () => {
  start();
  const f = s.game.fighters[0];
  const head = f.doll.part("head"),
    chest = f.doll.part("chest");
  f.health.stunnedUntil = s.game.seconds + 1;
  head.setRotation(qMul(chest.rotation(), qYaw(2)), true);
  advance();
  expect(head.angvel().y - chest.angvel().y).toBeLessThan(-0.1);
});
