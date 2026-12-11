import { describe, expect, it } from "vitest";
import { createMaze } from "./maze";
import { tankMazeRules } from "./rules";
import { NUCLEAR_CORE_RADIUS, NUCLEAR_BLAST_RADIUS } from "./special-weapons";
import { WEAPON_AMMO } from "./weapons";
import type { TankInput, WeaponKind } from "./types";

function setup(kind: WeaponKind) {
  const state = tankMazeRules.create({ matchId: "arsenal", players: [0, 1, 2].map((seat) => ({ id: `p${seat}`, name: `P${seat}`, seat })), settings: { seed: 42, roundSeconds: 90 }, random: Math.random });
  state.maze = createMaze(42, 10, 8);
  state.maze.walls = state.maze.walls.slice(0, 4);
  Object.assign(state.tanks[0], { x: 200, y: 200, angle: 0, cooldown: 0, weapon: kind, ammo: WEAPON_AMMO[kind] });
  Object.assign(state.tanks[1], { x: 600, y: 200, angle: Math.PI });
  Object.assign(state.tanks[2], { x: 600, y: 500 });
  state.pickupTimer = 1000;
  let seq = 0;
  const step = (input: Partial<TankInput> = {}, frames = 1) => {
    for (let i = 0; i < frames; i += 1) {
      tankMazeRules.apply(state, "p0", { seq: ++seq, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, ...input }, 0);
      tankMazeRules.step(state, 1 / 60, seq * 1000 / 60);
    }
  };
  return { state, step };
}

describe("classic special weapons", () => {
  it.each(["laser", "shotgun", "homing", "mine"] as const)("spends %s after one deployment", (kind) => {
    const { state, step } = setup(kind);
    step({ fire: true });
    expect(state.tanks[0].ammo).toBe(0);
    expect(state.tanks[0].weapon).toBeNull();
  });

  it("ends the single gatling burst when released after firing", () => {
    const { state, step } = setup("gatling");
    step({ fire: true });
    expect(state.bullets[0].kind).toBe("gatling");
    expect(state.tanks[0].ammo).toBe(23);
    step();
    expect(state.tanks[0].weapon).toBeNull();
    expect(state.tanks[0].ammo).toBe(0);
  });
  it("launches a frag bomb, requires a fresh press to detonate, and emits radial shards", () => {
    const { state, step } = setup("frag");
    step({ fire: true }, 20);
    expect(state.bullets.filter((bullet) => !bullet.fragment)).toHaveLength(1);
    expect(state.blasts).toHaveLength(0);
    expect(state.tanks[0].ammo).toBe(0);
    step(); step({ fire: true });
    expect(state.bullets.filter((bullet) => !bullet.fragment)).toHaveLength(0);
    expect(state.bullets.filter((bullet) => bullet.fragment)).toHaveLength(24);
    expect(state.blasts).toHaveLength(1);
    expect(state.tanks[0].weapon).toBeNull();
    expect(new Set(state.bullets.map((bullet) => Math.hypot(bullet.vx, bullet.vy).toFixed(3))).size).toBeGreaterThan(15);
  });

  it("auto-detonates an abandoned bomb and sends fragments through walls after impact", () => {
    const { state, step } = setup("frag");
    step({ fire: true });
    state.bullets[0].age = 4;
    state.maze.walls.push({ x: 260, y: 0, width: 5, height: 640 });
    step({}, 20);
    expect(state.blasts.length).toBeGreaterThan(0);
    expect(state.bullets.every((bullet) => bullet.fragment)).toBe(true);
    expect(state.bullets.some((bullet) => bullet.piercedWalls?.length)).toBe(true);
    step({}, 30);
    expect(state.bullets.some((bullet) => bullet.x > 265)).toBe(true);
  });

  it("places one mine per press, arms it, reveals on contact and explodes after movement", () => {
    const { state, step } = setup("mine");
    step({ fire: true }, 20);
    expect(state.mines).toHaveLength(1);
    expect(state.mines[0].x).toBe(176);
    expect(state.tanks[0].ammo).toBe(0);
    step({}, 35);
    Object.assign(state.tanks[1], { x: 176, y: 200 });
    step();
    expect(state.mines[0].triggeredBy).toBe("p1");
    step({}, 10);
    expect(state.mines).toHaveLength(1);
    expect(state.blasts).toHaveLength(0);
    state.tanks[1].x += 6;
    step();
    expect(state.mines).toHaveLength(0);
    expect(state.blasts).toHaveLength(1);
  });

  it("discards retired wall-piercing weapons without firing", () => {
    const { state, step } = setup("deathray");
    step({ fire: true }, 125);
    expect(state.lasers).toHaveLength(0);
    expect(state.tanks[0].weapon).toBeNull();
  });

  it("lets a tank use a wall as cover from the nuclear outer ring", () => {
    const { state, step } = setup("nuclear");
    Object.assign(state.tanks[0], { nuclearTarget: { x: 300, y: 200 }, charge: .01 });
    Object.assign(state.tanks[1], { x: 340, y: 200 });
    state.maze.walls = [{ x: 320, y: 0, width: 8, height: state.maze.height }];
    expect(40).toBeGreaterThan(NUCLEAR_CORE_RADIUS);
    expect(40).toBeLessThan(NUCLEAR_BLAST_RADIUS);
    step();
    expect(state.tanks[1].alive).toBe(true);
  });

  it("expires gatling ammo from the initial press even when cooldown blocks every shot", () => {
    const { state, step } = setup("gatling");
    state.tanks[0].cooldown = 3;
    step({ fire: true }, 151);
    expect(state.bullets).toHaveLength(0);
    expect(state.tanks[0].weapon).toBeNull();
    expect(state.tanks[0].ammo).toBe(0);
    step({ fire: true }, 40);
    expect(state.bullets).toHaveLength(0);
    step();
    step({ fire: true });
    expect(state.bullets[0].kind).toBeUndefined();
  });

  it("cleans up mines, missiles, charges and blasts on a new round", () => {
    const { state, step } = setup("mine");
    step({ fire: true });
    state.tanks[0].charge = 1;
    state.tanks[1].alive = false; state.tanks[2].alive = false;
    step({}, 80);
    expect(state.round).toBe(2);
    expect(state.mines).toHaveLength(0);
    expect(state.blasts).toHaveLength(0);
    expect(state.tanks.every((tank) => tank.charge === 0 && !tank.triggerHeld)).toBe(true);
  });
});
