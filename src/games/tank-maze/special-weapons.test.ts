import { describe, expect, it } from "vitest";
import { createMaze } from "./maze";
import { tankMazeRules } from "./rules";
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
  it("launches a frag bomb, requires a fresh press to detonate, and emits radial shards", () => {
    const { state, step } = setup("frag");
    step({ fire: true }, 20);
    expect(state.bullets.filter((bullet) => !bullet.fragment)).toHaveLength(1);
    expect(state.blasts).toHaveLength(0);
    expect(state.tanks[0].ammo).toBe(0);
    step(); step({ fire: true });
    expect(state.bullets.filter((bullet) => !bullet.fragment)).toHaveLength(0);
    expect(state.bullets.filter((bullet) => bullet.fragment)).toHaveLength(20);
    expect(state.blasts).toHaveLength(1);
    expect(state.tanks[0].weapon).toBeNull();
    expect(new Set(state.bullets.map((bullet) => Math.round(Math.atan2(bullet.vy, bullet.vx) * 100))).size).toBe(20);
  });

  it("auto-detonates an abandoned bomb and stops fragments at walls", () => {
    const { state, step } = setup("frag");
    step({ fire: true });
    state.bullets[0].age = 4;
    state.maze.walls.push({ x: 260, y: 0, width: 5, height: 640 });
    step({}, 20);
    expect(state.blasts.length).toBeGreaterThan(0);
    expect(state.bullets.every((bullet) => bullet.fragment)).toBe(true);
    expect(state.bullets.some((bullet) => bullet.stopped)).toBe(true);
    expect(state.bullets.every((bullet) => bullet.x < 260)).toBe(true);
  });

  it("places one mine per press, arms it, reveals on contact and explodes after movement", () => {
    const { state, step } = setup("mine");
    step({ fire: true }, 20);
    expect(state.mines).toHaveLength(1);
    expect(state.mines[0].x).toBe(176);
    expect(state.tanks[0].ammo).toBe(2);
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

  it("steers the RC missile while allowing the tank to drive forward and releases control on expiry", () => {
    const { state, step } = setup("remote");
    step({ fire: true });
    const tank = { x: state.tanks[0].x, y: state.tanks[0].y, angle: state.tanks[0].angle };
    step({ forward: true, turnRight: true, fire: true }, 10);
    expect(state.tanks[0]).toMatchObject({ y: tank.y, angle: tank.angle });
    expect(state.tanks[0].x).toBeGreaterThan(tank.x);
    expect(state.bullets).toHaveLength(1);
    expect(state.bullets[0].vy).toBeGreaterThan(0);
    state.bullets[0].age = 7;
    step(); step({ forward: true });
    expect(state.tanks[0].weapon).toBeNull();
    expect(state.tanks[0].x).toBeGreaterThan(tank.x);
  });

  it("charges the death ray, locks the tank and hits all tanks across interior walls", () => {
    const { state, step } = setup("deathray");
    state.tanks[2].x = 700; state.tanks[2].y = 200;
    state.maze.walls.push({ x: 350, y: 0, width: 5, height: 640 });
    step({ fire: true });
    step({ forward: true, turnRight: true }, 119);
    expect(state.lasers).toHaveLength(0);
    expect(state.tanks[1].alive).toBe(true);
    expect(state.tanks[0]).toMatchObject({ x: 200, y: 200, angle: 0 });
    step({}, 2);
    expect(state.lasers).toHaveLength(1);
    expect(state.lasers[0].kind).toBe("deathray");
    expect(state.lasers[0].points.at(-1)?.x).toBe(795);
    expect(state.tanks[1].alive).toBe(false);
    expect(state.tanks[2].alive).toBe(false);
    expect(state.scores.p0).toBe(1);
    expect(state.tanks[0].weapon).toBeNull();
  });

  it("spins up the gatling before firing and resets spin when released", () => {
    const { state, step } = setup("gatling");
    step({ fire: true }, 30);
    expect(state.bullets).toHaveLength(0);
    expect(state.tanks[0].charge).toBeGreaterThan(0);
    step();
    expect(state.tanks[0].charge).toBe(0);
    step({ fire: true }, 62);
    expect(state.bullets.length).toBeGreaterThan(0);
    expect(state.tanks[0].ammo).toBeLessThan(24);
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
