import { describe, expect, it } from "vitest";
import { setRoundPlayers } from "./round-roster";
import { tankMazeRules } from "./rules";

describe("next round roster", () => {
  it("spawns ready newcomers at the next boundary while keeping existing points", () => {
    const players = [0, 1].map((seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
    const state = tankMazeRules.create({ matchId: "same", players, settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
    const newcomer = { id: "new", name: "New", seat: 2 };
    expect(setRoundPlayers(state, [...players, newcomer])).toBe(false);
    state.tanks[1].alive = false;
    tankMazeRules.step(state, 1 / 60, 0);
    expect(state.scores.p0).toBe(1);
    expect(setRoundPlayers(state, [...players, newcomer])).toBe(true);
    tankMazeRules.step(state, 1.3, 1300);
    expect(state.matchId).toBe("same");
    expect(state.round).toBe(2);
    expect(state.tanks.map((tank) => tank.playerId)).toEqual(["p0", "p1", "new"]);
    expect(state.scores).toEqual({ p0: 1, p1: 0, new: 0 });
    expect(state.inputs.new).toMatchObject({ seq: 0, fire: false });
    expect(new Set(state.tanks.map((tank) => `${tank.x},${tank.y}`)).size).toBe(3);
  });
  it("rejects solo and duplicate rosters without granting points", () => {
    const player = { id: "p0", name: "P0", seat: 0 };
    const state = tankMazeRules.create({ matchId: "same", players: [player, { id: "p1", name: "P1", seat: 1 }], settings: { seed: 1, roundSeconds: 0 }, random: Math.random });
    state.phase = "round-end";
    expect(setRoundPlayers(state, [player])).toBe(false);
    expect(setRoundPlayers(state, [player, player])).toBe(false);
    expect(state.scores.p0).toBe(0);
  });
});
