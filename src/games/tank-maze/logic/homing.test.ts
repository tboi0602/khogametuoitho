import { describe, expect, it } from "vitest";
import { HOMING_TARGET_RADIUS, homingAngle, homingTarget } from "./homing";
import { tankMazeRules } from "./rules";

describe("homing target selection", () => {
  it("prefers an exposed tank over one closer behind a wall", () => {
    const state = tankMazeRules.create({ matchId: "seek", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
    Object.assign(state.tanks[0], { x: 180, y: 100 });
    Object.assign(state.tanks[1], { x: 100, y: 300 });
    state.maze.walls = [{ x: 150, y: 60, width: 5, height: 80 }];
    const missile = { id: 1, ownerId: "p0", x: 100, y: 100, vx: 135, vy: 0, age: 2 };
    expect(homingTarget(state, missile)?.playerId).toBe("p1");
    state.maze.walls = [];
    expect(homingTarget(state, missile)?.playerId).toBe("p1");
  });

  it("chooses a route around a wall instead of steering into it", () => {
    const state = tankMazeRules.create({ matchId: "route", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 2, roundSeconds: 0 }, random: Math.random });
    Object.assign(state.tanks[0], { x: 700, y: 700 });
    Object.assign(state.tanks[1], { x: 260, y: 100 });
    state.maze.walls = [{ x: 150, y: 55, width: 5, height: 90 }];
    const missile = { id: 2, ownerId: "p0", x: 100, y: 100, vx: 135, vy: 0, age: 2 };
    const target = homingTarget(state, missile);
    expect(target?.playerId).toBe("p1");
    expect(Math.abs(homingAngle(state, missile, target!))).toBeGreaterThan(.1);
  });

  it("escapes the wall face after impact and continues toward the target", () => {
    const state = tankMazeRules.create({ matchId: "escape", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 3, roundSeconds: 0 }, random: Math.random });
    Object.assign(state.tanks[0], { x: 700, y: 700 });
    Object.assign(state.tanks[1], { x: 400, y: 100 });
    state.maze.walls = [{ x: 150, y: 55, width: 5, height: 90 }];
    state.bullets = [{ id: 3, ownerId: "p0", x: 130, y: 100, vx: 135, vy: 0, age: 2, kind: "homing" }];
    for (let frame = 0; frame < 420 && state.bullets.length; frame += 1) tankMazeRules.step(state, 1 / 60, frame * 16);
    expect(state.tanks[1].alive).toBe(false);
  });

  it("can retarget its owner after a wall bounce when the owner is closest", () => {
    const state = tankMazeRules.create({ matchId: "self", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 4, roundSeconds: 0 }, random: Math.random });
    Object.assign(state.tanks[0], { x: 100, y: 100 });
    Object.assign(state.tanks[1], { x: 420, y: 100 });
    const missile = { id: 4, ownerId: "p0", x: 130, y: 100, vx: -135, vy: 0, age: 2, kind: "homing" as const, homingBounced: true };
    expect(homingTarget(state, missile)?.playerId).toBe("p0");
  });

  it("does not acquire a target outside its lock radius", () => {
    const state = tankMazeRules.create({ matchId: "range", players: [0, 1].map((seat) => ({ id: `p${seat}`, name: "P", seat })), settings: { seed: 5, roundSeconds: 0 }, random: Math.random });
    Object.assign(state.tanks[0], { x: 100, y: 100 });
    Object.assign(state.tanks[1], { x: 100 + HOMING_TARGET_RADIUS + 20, y: 100 });
    expect(homingTarget(state, { id: 5, ownerId: "p0", x: 100, y: 100, vx: 135, vy: 0, age: 2 })).toBeUndefined();
  });
});
