import { describe, expect, it } from "vitest";
import { LASER_FLASH_SECONDS, traceLaser } from "./laser";
import { tankMazeRules } from "./rules";
import { detectSounds, soundSnapshot } from "../client/audio";

function setup() {
  const state = tankMazeRules.create({ matchId: "laser", players: [{ id: "p1", name: "P1", seat: 0 }, { id: "p2", name: "P2", seat: 1 }], settings: { seed: 42, roundSeconds: 90 }, random: Math.random });
  state.maze.walls = state.maze.walls.slice(0, 4);
  Object.assign(state.tanks[0], { x: 100, y: 100, angle: 0, weapon: "laser", ammo: 2, cooldown: 0 });
  Object.assign(state.tanks[1], { x: 500, y: 100, angle: Math.PI });
  return state;
}

function fire(state: ReturnType<typeof setup>, playerId = "p1") {
  tankMazeRules.apply(state, playerId, { seq: 1, forward: false, backward: false, turnLeft: false, turnRight: false, fire: true }, 0);
}

describe("instant ricochet laser", () => {
  it("limits the full reflected path to two thirds of the former range", () => {
    const state = setup();
    state.maze.walls = [];
    const shot = traceLaser(state.tanks[0], state.maze, []);
    const distance = shot.points.slice(1).reduce((sum, point, i) => sum + Math.hypot(point.x - shot.points[i].x, point.y - shot.points[i].y), 0);
    expect(distance).toBeCloseTo(700 * 2 / 3);
    state.tanks[1].x = 610;
    expect(traceLaser(state.tanks[0], state.maze, state.tanks).hitPlayerId).toBeNull();
  });
  it("hits a distant tank in one step and flashes exactly along the aim guide", () => {
    const state = setup();
    const guide = traceLaser(state.tanks[0], state.maze, state.tanks);
    const previous = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    fire(state);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.bullets).toHaveLength(0);
    expect(state.lasers).toHaveLength(1);
    expect(state.lasers[0].points).toEqual(guide.points);
    expect(state.tanks[1].alive).toBe(false);
    expect(state.scores.p1).toBe(1);
    expect(state.tanks[0].ammo).toBe(1);
    const next = soundSnapshot(tankMazeRules.getPlayerView(state, "p1"));
    expect(detectSounds(previous, next)).toEqual(["laser", "explosion"]);
    expect(detectSounds(next, next)).toEqual([]);
    tankMazeRules.step(state, LASER_FLASH_SECONDS + .01, 220);
    expect(state.lasers).toHaveLength(0);
    expect(state.scores.p1).toBe(1);
  });

  it("reflects off a thin wall, blocks targets behind it and can hit the shooter", () => {
    const state = setup();
    state.maze.walls.push({ x: 200, y: 40, width: 8, height: 150 });
    const guide = traceLaser(state.tanks[0], state.maze, state.tanks);
    expect(guide.points[1]).toEqual({ x: 200, y: 100 });
    expect(guide.hitPlayerId).toBe("p1");
    fire(state);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.tanks[0].alive).toBe(false);
    expect(state.tanks[1].alive).toBe(true);
    expect(state.scores.p2).toBe(1);
  });

  it("resolves simultaneous opposing lasers as a draw", () => {
    const state = setup();
    Object.assign(state.tanks[1], { weapon: "laser", ammo: 1, cooldown: 0 });
    fire(state); fire(state, "p2");
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.lasers).toHaveLength(2);
    expect(state.tanks.every((tank) => !tank.alive)).toBe(true);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
  });

  it("allows firing laser even when ordinary bullets have reached their limit", () => {
    const state = setup();
    state.bullets = Array.from({ length: 5 }, (_, id) => ({ id: id + 50, ownerId: "p1", x: 400, y: 400, vx: 0, vy: 155, age: 0 }));
    fire(state);
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.lasers).toHaveLength(1);
    expect(state.tanks[1].alive).toBe(false);
  });
});
