import { describe, expect, it } from "vitest";
import { createMaze, seededRandom } from "./maze";
import { tankMazeRules } from "./rules";

const players = [{ id: "p1", name: "Minh", seat: 0 }, { id: "p2", name: "Lan", seat: 1 }];

describe("Tank Maze", () => {
  it("generates a reproducible maze", () => {
    expect(createMaze(42)).toEqual(createMaze(42));
    expect(createMaze(42)).not.toEqual(createMaze(43));
    expect(seededRandom(9)()).toBe(seededRandom(9)());
  });

  it("starts clean with two live tanks", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { targetScore: 5, roundSeconds: 90, seed: 2 }, random: Math.random });
    expect(state.tanks).toHaveLength(2);
    expect(state.tanks.every((tank) => tank.alive)).toBe(true);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
  });

  it("rejects old input sequences", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { targetScore: 5, roundSeconds: 90, seed: 2 }, random: Math.random });
    const action = { seq: 2, forward: true, backward: false, turnLeft: false, turnRight: false, fire: false };
    expect(tankMazeRules.apply(state, "p1", action, 0)).toBe(true);
    expect(tankMazeRules.apply(state, "p1", { ...action, seq: 1 }, 0)).toBe(false);
  });

  it("ends a timed-out round without awarding a point", () => {
    const state = tankMazeRules.create({ matchId: "m1", players, settings: { targetScore: 5, roundSeconds: .001, seed: 2 }, random: Math.random });
    tankMazeRules.step(state, 1 / 60, 16);
    expect(state.phase).toBe("round-end");
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
  });
});
