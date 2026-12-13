import { describe, expect, it } from "vitest";
import { caroRules } from "./rules";

const players = [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }];
const create = () => caroRules.create({ matchId: "m", players, settings: { winLength: 5 }, random: () => 0 });
const place = (x: number, y: number) => ({ type: "place" as const, x, y });

describe("caro rules", () => {
  it.each([[1, 0], [0, 1], [1, 1], [1, -1]])("continues when both ends are blocked along (%i, %i)", (dx, dy) => {
    const state = create();
    for (const n of [-2, -1, 1, 2]) state.board[`${n * dx},${n * dy}`] = "x";
    for (const n of [-3, 3]) state.board[`${n * dx},${n * dy}`] = "o";
    expect(caroRules.apply(state, "a", place(0, 0), 0)).toBe(true);
    expect(state).toMatchObject({ phase: "playing", winnerId: null, winningLine: [], currentPlayerId: "b", scores: { a: 0, b: 0 } });
  });
  it.each([-3, 3])("allows O to win with only one end blocked at %i", x => {
    const state = create();
    state.currentPlayerId = "b";
    for (const n of [-2, -1, 1, 2]) state.board[`${n},0`] = "o";
    state.board[`${x},0`] = "x";
    caroRules.apply(state, "b", place(0, 0), 0);
    expect(state.winnerId).toBe("b");
  });
  it("checks the other directions when a longer line is blocked at both ends", () => {
    const state = create();
    for (const n of [-2, -1, 1, 2, 3]) state.board[`${n},0`] = "x";
    state.board["-3,0"] = state.board["4,0"] = "o";
    for (const n of [-2, -1, 1, 2]) state.board[`0,${n}`] = "x";
    caroRules.apply(state, "a", place(0, 0), 0);
    expect(state.winnerId).toBe("a");
    expect(state.winningLine).toHaveLength(5);
    expect(state.winningLine.every(key => key.startsWith("0,"))).toBe(true);
  });
  it("wins with five contiguous marks on an unbounded board", () => {
    const state = create();
    for (let x = 0; x < 4; x++) { expect(caroRules.apply(state, "a", place(x, 0), 0)).toBe(true); expect(caroRules.apply(state, "b", place(x, 1), 0)).toBe(true); }
    expect(caroRules.apply(state, "a", place(4, 0), 0)).toBe(true);
    expect(state.winnerId).toBe("a");
    expect(state.scores.a).toBe(1);
    expect(state.winningLine).toHaveLength(5);
    expect(state.lastMove).toBe("4,0");
    expect(caroRules.apply(state, "a", { type: "rematch" }, 0)).toBe(true);
    expect(state.lastMove).toBeNull();
    expect(state.currentPlayerId).toBe("b");
    expect(caroRules.apply(state, "a", place(0, 0), 0)).toBe(false);
    expect(caroRules.apply(state, "b", place(0, 0), 0)).toBe(true);
    expect(state.board["0,0"]).toBe("o");
  });
  it("alternates the opener regardless of winner, turn or rematch requester", () => {
    const state = create();
    for (const [round, starter] of [[1, "a"], [2, "b"], [3, "a"], [4, "b"]] as const) {
      expect(state.currentPlayerId).toBe(starter);
      expect(caroRules.apply(state, "b", { type: "surrender", round }, 0)).toBe(true);
      expect(state.scores).toEqual({ a: round, b: 0 });
      expect(caroRules.apply(state, "b", { type: "rematch" }, 0)).toBe(true);
      expect(state.surrenderedBy).toBeNull();
      expect(state.winnerId).toBeNull();
    }
  });
  it("keeps the board and awards a single point for surrender, even out of turn", () => {
    const state = create();
    caroRules.apply(state, "a", place(1, 2), 0);
    const action = { type: "surrender", round: 1 } as const;
    expect(caroRules.parseAction({ ...action, playerId: "b" })).toEqual(action);
    expect(caroRules.apply(state, "outsider", action, 0)).toBe(false);
    expect(caroRules.apply(state, "a", action, 0)).toBe(true);
    expect(caroRules.getPlayerView(state, "b")).toMatchObject({
      phase: "finished", winnerId: "b", surrenderedBy: "a", scores: { a: 0, b: 1 },
      marks: { "1,2": "x" }, lastMove: "1,2", moveCount: 1, winningLine: [],
    });
    expect(caroRules.getResult(state)?.standings[1].rank).toBe(1);
    expect(caroRules.apply(state, "a", action, 0)).toBe(false);
    expect(caroRules.apply(state, "b", action, 0)).toBe(false);
    expect(caroRules.apply(state, "b", place(0, 1), 0)).toBe(false);
    expect(caroRules.apply(state, "a", { type: "rematch" }, 0)).toBe(true);
    expect(caroRules.apply(state, "a", action, 0)).toBe(false);
    expect(state.scores.b).toBe(1);
    expect(state.board).toEqual({});
    expect(state.phase).toBe("playing");
  });
  it("rejects invalid surrender rounds", () => {
    for (const round of [undefined, "1", 0, -1, 1.5, Infinity]) {
      expect(caroRules.parseAction({ type: "surrender", round })).toBeNull();
    }
  });
  it("rejects occupied cells and out-of-turn actions", () => {
    const state = create();
    expect(caroRules.apply(state, "b", place(0, 0), 0)).toBe(false);
    expect(state.lastMove).toBeNull();
    expect(caroRules.apply(state, "a", place(0, 0), 0)).toBe(true);
    expect(caroRules.apply(state, "b", place(0, 0), 0)).toBe(false);
    expect(caroRules.getPlayerView(state, "b").lastMove).toBe("0,0");
    expect(caroRules.apply(state, "b", place(-2, 1), 0)).toBe(true);
    expect(caroRules.getPlayerView(state, "a").lastMove).toBe("-2,1");
  });
});
