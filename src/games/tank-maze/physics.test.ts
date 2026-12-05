import { describe, expect, it } from "vitest";
import { tankMazeRules } from "./rules";
import { createMaze } from "./maze";
import { barrelClear, tankFits } from "./physics";
import type { WeaponKind } from "./types";

function setup(weapon: WeaponKind | null) {
  const state = tankMazeRules.create({ matchId: "wall", players: [0, 1, 2].map((seat) => ({ id: `p${seat}`, name: `P${seat}`, seat })), settings: { seed: 2, roundSeconds: 90 }, random: Math.random });
  state.maze = createMaze(2, 10, 8); state.maze.walls = state.maze.walls.slice(0, 4);
  state.maze.walls.push({ x: 119, y: 50, width: 3, height: 100 });
  Object.assign(state.tanks[0], { x: 100, y: 100, angle: 0, weapon, ammo: 3, charge: weapon === "gatling" ? -1 : 0, cooldown: 0 });
  Object.assign(state.tanks[1], { x: 400, y: 100 });
  Object.assign(state.tanks[2], { x: 600, y: 500 });
  state.pickupTimer = 100;
  return state;
}

describe("barrel and thin-wall collision", () => {
  it.each([null, "laser", "shotgun", "gatling", "homing", "frag", "remote"] as const)("does not spawn %s shots beyond a wall inside the barrel", (weapon) => {
    const state = setup(weapon);
    tankMazeRules.apply(state, "p0", { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true }, 0);
    tankMazeRules.step(state, 1 / 60, 0);
    expect(state.bullets).toHaveLength(0);
    expect(state.lasers).toHaveLength(0);
    expect(state.tanks[0].ammo).toBe(3);
    expect(state.tanks[1].alive).toBe(true);
  });

  it("blocks driving and rotating the barrel into walls", () => {
    const state = setup(null);
    state.tanks[0].x = 92;
    tankMazeRules.apply(state, "p0", { seq: 1, forward: true, backward: false, turnLeft: false, turnRight: false, fire: false }, 0);
    for (let i = 0; i < 30; i += 1) tankMazeRules.step(state, 1 / 60, i * 16);
    expect(state.tanks[0].x).toBeLessThan(119 - 23 - 3);
    expect(tankFits(state.maze, state.tanks[0].x, state.tanks[0].y, 0)).toBe(true);
    expect(barrelClear(state.maze, 100, 100, -Math.PI / 2)).toBe(true);
    expect(barrelClear(state.maze, 100, 100, 0)).toBe(false);
  });

  it("allows P2 to move while firing both missile types", () => {
    for (const weapon of ["homing", "remote"] as const) {
      const state = setup(null); state.maze.walls = state.maze.walls.slice(0, 4);
      Object.assign(state.tanks[1], { x: 400, y: 200, angle: 0, weapon, ammo: 2, cooldown: 0 });
      tankMazeRules.apply(state, "p1", { seq: 1, forward: true, backward: false, turnLeft: false, turnRight: false, fire: true }, 0);
      for (let i = 0; i < 20; i += 1) tankMazeRules.step(state, 1 / 60, i * 16);
      expect(state.tanks[1].x).toBeGreaterThan(420);
      expect(state.bullets.some((bullet) => bullet.ownerId === "p1" && bullet.kind === weapon)).toBe(true);
    }
  });
});
