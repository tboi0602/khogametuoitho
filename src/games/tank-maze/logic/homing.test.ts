import { describe, expect, it } from "vitest";
import { homingTarget } from "./homing";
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
    expect(homingTarget(state, missile)?.playerId).toBe("p0");
  });
});
