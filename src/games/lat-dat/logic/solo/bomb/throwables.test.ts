import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../../physics";
import { v3 } from "../../math";
import { placeRagdoll } from "../../ragdoll/body";
import { bombSizeOptions, type BombSize } from "../../mode";
import { held } from "../handling";
import { soloRules } from "../rules";
import { quarryItems } from "./throwables";

beforeAll(() => initPhysics());

function setup(stunSeconds = 1.2, size: BombSize = "medium", bot = false) {
  const players = [
    { id: bot ? "dummy-1" : "p0", name: "Bắp", seat: 0 },
    { id: "p1", name: "Bơ", seat: 1 },
  ];
  const state = soloRules.create({
    players,
    matchId: "throw",
    random: () => 0.27,
    settings: {
      mode: "solo",
      map: "bomb-tag",
      target: 3,
      maxHp: 100,
      bomb: { count: 1, duration: 30, size, stunSeconds },
    },
  });
  const r = state.game;
  r.phase = "fight";
  const [a, b] = r.fighters;
  function advance(n: number) {
    for (let i = 0; i < n; i++) soloRules.step(state, 1 / 60, i);
  }
  function throwItem(kind: (typeof quarryItems)[number]) {
    placeRagdoll(a.doll, v3(0, 2.85, -2.3), 0);
    placeRagdoll(b.doll, v3(0, 2.85, 2.6), Math.PI);
    a.pilot.input.yaw = a.pilot.facing = 0;
    b.pilot.input.yaw = b.pilot.facing = Math.PI;
    const w = r.weapons.find((w) => w.kind === kind)!;
    w.body.setTranslation(v3(0.28, 3.16, -1.47), true);
    advance(45);
    Object.assign(a.pilot.input, { left: true, pitch: -0.1 });
    advance(24);
    expect(held(r, a, "L")).toBe(w);
    expect(soloRules.apply(state, a.person.id, { type: "throw", seq: 2, round: 1 }, 0)).toBe(true);
    expect(w.launched).toBe(true);
    return w;
  }
  return { r, a, b, state, advance, throwItem };
}

it.each(quarryItems)("throws %s, stuns without passing the bomb and allows the opponent to pick it up", (kind) => {
  const { r, a, b, state, advance, throwItem } = setup();
  try {
    const w = throwItem(kind);
    const timer = r.bombTag!.bombs[0].timer;
    for (let i = 0; i < 42 && !b.health.stunnedUntil; i++) advance(1);
    const view = soloRules.getPlayerView(state, b.person.id);
    expect(view.fighters[1].stunned).toBe(true);
    expect(view.fighters[0].stunned).toBe(false);
    expect(view.maxHp).toBe(0);
    expect(view.hits).toHaveLength(1);
    expect(view.hits[0].amount).toBe(0);
    expect(b.health.stunnedUntil - r.seconds).toBeCloseTo(1.2);
    expect(w.launched).toBe(false);
    expect(soloRules.apply(state, b.person.id, { type: "throw", seq: 3, round: 1 }, 0)).toBe(false);
    advance(73);
    expect(soloRules.getPlayerView(state, a.person.id).fighters[1].stunned).toBe(false);
    expect(r.bombTag!.bombs[0].holder).toBe(a.person.id);
    expect(r.bombTag!.bombs[0].timer).toBeLessThan(timer - 1.2);
    expect(r.weapons).toContain(w);
    const p = w.body.translation();
    placeRagdoll(b.doll, v3(p.x - 0.28, 2.85, p.z - 0.75), 0);
    b.pilot.input.yaw = b.pilot.facing = 0;
    b.pilot.input.left = true;
    advance(4);
    expect(held(r, b, "L")).toBe(w);
    expect(w.source).toBe(b.person.id);
  } finally {
    r.world.free();
  }
});

it("disables stun for a zero duration without removing loose items", () => {
  const { r, b, advance, throwItem } = setup(0);
  try {
    const w = throwItem("brick");
    advance(36);
    expect(w.launched).toBe(false);
    expect(b.health.stunnedUntil).toBe(0);
    expect(r.hits).toHaveLength(0);
  } finally {
    r.world.free();
  }
});

it("allows the chasing bot to pick up and throw a nearby rock", () => {
  const { r, a, b, advance } = setup(1.2, "medium", true);
  try {
    placeRagdoll(a.doll, v3(0, 2.85, -2.9), 0);
    placeRagdoll(b.doll, v3(0, 2.85, 3.46), Math.PI);
    a.pilot.input.yaw = a.pilot.facing = 0;
    b.pilot.input.yaw = b.pilot.facing = Math.PI;
    r.bombTag!.assignDelay = 0;
    const w = r.weapons.find((w) => w.kind === "pebble")!;
    w.body.setTranslation(v3(0.28, 3.16, -1.94), true);
    advance(14);
    expect(w.owner).toBe(a.person.id);
    advance(31);
    expect(w.owner).toBe("");
    expect(b.health.stunnedUntil).toBeGreaterThan(r.seconds);
    expect(r.bombTag!.bombs[0].holder).toBe(a.person.id);
  } finally {
    r.world.free();
  }
});

it.each(bombSizeOptions)("keeps all four kinds in play in the %s quarry, even when squeezed outside", (size) => {
  const { r, advance } = setup(1.5, size);
  try {
    const ids = r.weapons.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(r.weapons.map((w) => w.kind))).toEqual(new Set(quarryItems));
    const w = r.weapons[0];
    w.body.setTranslation(v3(0, 1, r.bombTag!.currentHalf + 3), true);
    w.launched = true;
    w.thrownUntil = 2.5;
    advance(1);
    expect(r.weapons.map((w) => w.id)).toEqual(ids);
    expect(w.launched).toBe(false);
    expect(Math.abs(w.body.translation().z)).toBeLessThan(3);
  } finally {
    r.world.free();
  }
});
