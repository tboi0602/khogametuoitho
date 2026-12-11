import { describe, expect, it } from "vitest";
import { caroRules } from "./rules";

const players = [{ id: "a", name: "A", seat: 0 }, { id: "b", name: "B", seat: 1 }];
const create = () => caroRules.create({ matchId: "m", players, settings: { winLength: 5 }, random: () => 0 });
const place = (x: number, y: number) => ({ type: "place" as const, x, y });

describe("caro rules", () => {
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
