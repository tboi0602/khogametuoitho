import { localOpponents } from "../local-opponents";
import { placeRagdoll } from "../../ragdoll/body";
import { v3 } from "../../math";
import { beforeAll, describe, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import type { BombSize } from "../../mode";
import { soloRules } from "../rules";
import { BOMB_HOLDER_SPEED, BOMB_PASS_IMMUNITY } from "./state";

const players = [
  { id: "p1", name: "An", seat: 0 },
  { id: "p2", name: "Binh", seat: 1 },
  { id: "p3", name: "Chi", seat: 2 },
];

function startBombMatch(duration = 10, count = 1, size: BombSize = "medium") {
  let seed = 0.2;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const state = soloRules.create({
    matchId: "bomb-test",
    players,
    settings: { mode: "solo", map: "bomb-tag", maxHp: 100, target: 2, bomb: { duration, count, size } },
    random,
  });
  for (const p of players) {
    soloRules.apply(state, p.id, { type: "ready", round: state.round }, 0);
  }
  for (let i = 0; i < 190 && state.game.phase !== "fight"; i++) {
    soloRules.step(state, 1 / 60, 0);
  }
  return state;
}

beforeAll(() => initPhysics());

describe("Bomb Tag mode — Open Quarry (Truyền Bom)", () => {
  it("starts online match immediately when only the room host (seat 0) clicks Start without waiting for guests", () => {
    const state = soloRules.create({
      matchId: "host-start-test",
      players,
      settings: {
        mode: "solo",
        map: "bomb-tag",
        maxHp: 100,
        target: 2,
        bomb: { duration: 15, count: 1, size: "medium" },
      },
      random: () => 0.4,
    });
    // Guests sending ready alone must NOT start the match before the host
    soloRules.apply(state, "p2", { type: "ready", round: state.round }, 0);
    soloRules.step(state, 1 / 60, 0);
    expect(state.game.phase).toBe("loading");

    // Host (seat 0) clicking Start immediately launches countdown -> fight without waiting for p3
    soloRules.apply(state, "p1", { type: "ready", round: state.round }, 0);
    soloRules.step(state, 1 / 60, 0);
    expect(state.game.phase).toBe("countdown");
    for (let i = 0; i < 190 && state.game.phase !== "fight"; i++) {
      soloRules.step(state, 1 / 60, 0);
    }
    expect(state.game.phase).toBe("fight");
  });

  it("supports configurable map width, boosts holder speed +30%, and hides timer when duration=0", () => {
    const state = startBombMatch(0, 1, "large");
    expect(state.game.phase).toBe("fight");
    expect(state.arena.bombMine?.half).toBe(28);
    for (let i = 0; i < 40; i++) soloRules.step(state, 1 / 60, 0);

    const view = soloRules.getPlayerView(state, "p1");
    expect(view.bombTag?.bombs.length).toBe(1);
    const bomb = view.bombTag!.bombs[0];
    expect(bomb.hidden).toBe(true);
    expect(bomb.left).toBe(-1);

    const holder = state.game.fighters.find((f) => f.person.id === bomb.holder)!;
    const safe = state.game.fighters.find((f) => f.person.id !== bomb.holder)!;
    expect(BOMB_HOLDER_SPEED).toBe(1.3);
    expect(holder.pilot.speedScale).toBe(BOMB_HOLDER_SPEED);
    expect(safe.pilot.speedScale).toBe(1);
  });

  it("uses custom timers, holder speed and at most one bomb per eligible player", () => {
    const roster = Array.from({ length: 7 }, (_, seat) => ({ id: "p" + seat, name: "player", seat }));
    const state = soloRules.create({
      matchId: "custom",
      players: roster,
      random: () => 0.35,
      settings: {
        mode: "solo",
        map: "bomb-tag",
        maxHp: 100,
        target: 12,
        bomb: { size: "small", duration: 24, count: 9, speedBonus: 45 },
      },
    });
    state.game.phase = "fight";
    for (let i = 0; i < 40; i++) soloRules.step(state, 1 / 60, i);
    const b = state.game.bombTag!;
    expect(state.game.target).toBe(12);
    expect(new Set(b.bombs.map((bomb) => bomb.holder)).size).toBe(6);
    expect(b.bombs.every((bomb) => bomb.maxTimer === 24)).toBe(true);
    expect(state.game.fighters.filter((f) => f.pilot.speedScale === 1.45)).toHaveLength(6);
    state.game.world.free();
  });

  it("blocks a sprint into a loaded ore cart and prevents passing through a bridge post", () => {
    const state = startBombMatch();
    const { game: r, arena } = state;
    const [runner, other] = r.fighters;
    const [x, , z] = arena.pieces.find((p) => p.kind === "cart")!.at;
    placeRagdoll(runner.doll, v3(x, 0.04, z - 4), 0);
    runner.pilot.facing = runner.pilot.input.yaw = 0;
    Object.assign(runner.pilot.input, { mz: 1, sprint: true });
    const b = r.bombTag!;
    b.bombs.push({
      id: 1,
      holder: runner.person.id,
      timer: 15,
      maxTimer: 15,
      hidden: false,
      immuneUntil: 0,
      lastFrom: "",
    });
    for (let i = 0; i < 100; i++) soloRules.step(state, 1 / 60, i);
    const p = runner.doll.part("pelvis").translation();
    expect(p.z).toBeGreaterThan(z - 2);
    expect(p.z).toBeLessThan(z - 0.8);

    const [u, , v] = arena.pieces.find((p) => p.kind === "pillar")!.at;
    runner.pilot.input.mz = 0;
    placeRagdoll(runner.doll, v3(u - 0.64, 0.04, v), 0);
    placeRagdoll(other.doll, v3(u + 0.64, 0.04, v), 0);
    soloRules.step(state, 1 / 60, 101);
    expect(b.bombs[0].holder).toBe(runner.person.id);
    r.world.free();
  });

  it("transfers bomb with 0.8s immunity, shrinks map after explosion, and awards Top 1/2/3 points without kills/deaths", () => {
    const state = startBombMatch(10, 1, "medium");
    for (let i = 0; i < 40; i++) soloRules.step(state, 1 / 60, 0);

    const bt = state.game.bombTag!;
    const initialHalf = bt.targetHalf;
    const bomb = bt.bombs[0];
    const firstHolderId = bomb.holder;
    const holder = state.game.fighters.find((f) => f.person.id === firstHolderId)!;
    const target = state.game.fighters.find((f) => f.person.id !== firstHolderId)!;

    for (let i = 0; i < Math.ceil(BOMB_PASS_IMMUNITY * 60) + 5; i++) {
      soloRules.step(state, 1 / 60, 0);
    }

    // Move entire target ragdoll right next to holder to trigger touch pass
    const hp = holder.doll.part("pelvis").translation();
    const tp = target.doll.part("pelvis").translation();
    const dx = hp.x + 0.5 - tp.x;
    const dy = hp.y - tp.y;
    const dz = hp.z - tp.z;
    for (const body of target.doll.bodies) {
      const p = body.translation();
      body.setTranslation({ x: p.x + dx, y: p.y + dy, z: p.z + dz }, true);
    }
    soloRules.step(state, 1 / 60, 0);

    expect(bomb.holder).toBe(target.person.id);
    expect(bomb.lastFrom).toBe(firstHolderId);

    // Must not bounce back during 0.8s immunity
    soloRules.step(state, 1 / 60, 0);
    expect(bomb.holder).toBe(target.person.id);
    expect(holder.pilot.speedScale).toBe(1);
    expect(target.pilot.speedScale).toBe(1.3);

    // Detonate first bomb (eliminates 3rd place) -> map targetHalf must shrink!
    bomb.timer = 0.01;
    soloRules.step(state, 1 / 60, 0);

    expect(target.out?.cause).toBe("bomb");
    expect(bt.wave).toBe(2);
    expect(bt.targetHalf).toBeLessThan(initialHalf);

    // Wait for next bomb assignment and detonate it to finish the round (2nd out, 1st wins!)
    for (let i = 0; i < 90 && bt.bombs.length === 0; i++) soloRules.step(state, 1 / 60, 0);
    expect(bt.bombs.length).toBe(1);
    bt.bombs[0].timer = 0.01;
    soloRules.step(state, 1 / 60, 0);

    expect(state.game.phase).toBe("result");
    expect(bt.roundAwards.map((a) => a.bonus)).toEqual([3, 2, 1]);

    // Verify kills & deaths stay 0 (podium points only!)
    for (const p of state.people) {
      expect(p.kills).toBe(0);
      expect(p.deaths).toBe(0);
    }
    const sortedPoints = state.people.map((p) => p.points).sort((a, b) => b - a);
    expect(sortedPoints).toEqual([3, 2, 1]);
  });
});

it("simulates nine simultaneous bombs and a ten-player podium without duplicating holders", () => {
  const settings = {
    mode: "solo",
    map: "bomb-tag",
    maxHp: 200,
    target: 11,
    bomb: { duration: 2, count: 9, size: "large", speedBonus: 65 },
  } as const;
  const roster = [{ id: "host", name: "Test", seat: 0 }, ...localOpponents(settings)];
  expect(roster).toHaveLength(10);
  const state = soloRules.create({ matchId: "busy", players: roster, random: () => 0.3, settings });
  const r = state.game;
  r.phase = "fight";
  for (let i = 0; i < 65; i++) soloRules.step(state, 1 / 60, i);
  const view = soloRules.getPlayerView(state, "host");
  expect(new Set(view.bombTag?.bombs.map((b) => b.holder)).size).toBe(9);
  expect(new TextEncoder().encode(JSON.stringify(view)).length).toBeLessThan(15000);
  for (let i = 65; i < 160; i++) soloRules.step(state, 1 / 60, i);
  expect(r.phase).toBe("result");
  expect(r.bombTag!.blasts).toHaveLength(9);
  expect(r.fighters.filter((f) => !f.out)).toHaveLength(1);
  expect(r.bombTag!.roundAwards.map((a) => a.bonus)).toEqual([3, 2, 1]);
  r.world.free();
});
