import { describe, expect, it } from "vitest";
import { drawerScore, guesserScore, rankPlayers } from "./scoring";

describe("ve-doan-tu scoring", () => {
  it("rewards faster guessers and earlier solve order", () => {
    const total = 80_000;
    const first = guesserScore(70_000, total, 0);
    const second = guesserScore(60_000, total, 1);
    const third = guesserScore(45_000, total, 2);
    const fourth = guesserScore(5_000, total, 3);

    expect(first).toBe(413);
    expect(second).toBe(355);
    expect(third).toBe(284);
    expect(fourth).toBe(119);
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(third);
    expect(third).toBeGreaterThan(fourth);
  });

  it("computes drawer score with average over eligible guessers and +50 sweep bonus", () => {
    expect(drawerScore([], 4)).toBe(0);
    expect(drawerScore([413, 355, 284], 4)).toBe(263);
    expect(drawerScore([413, 374, 340, 306], 4)).toBe(408);
    expect(drawerScore([169], 4)).toBe(42);
  });

  it("ranks by score, then correctCount, then seat", () => {
    const ranked = rankPlayers([
      { player: { id: "b", name: "B", seat: 2 }, score: 300, correctCount: 1 },
      { player: { id: "a", name: "A", seat: 0 }, score: 300, correctCount: 2 },
      { player: { id: "c", name: "C", seat: 1 }, score: 450, correctCount: 2 },
    ]);
    expect(ranked.map((r) => r.player.id)).toEqual(["c", "a", "b"]);
  });
});
