import { it, expect } from "vitest";
import { hunterForRound } from "./rounds";
it("alternates a pair only on new matches, draws larger rooms independently", () => {
  const room = {},
    players = ["a", "b", "c"].map((id, seat) => ({ id, name: id, seat })),
    pair = players.slice(0, 2);
  const pick = (match: string, list = pair, r = 0) =>
    hunterForRound(room, match, list, () => r);
  expect(pick("1")).toBe("a");
  expect(pick("1", pair, 0.99)).toBe("a");
  expect(pick("2", [...pair].reverse())).toBe("b");
  expect(pick("3")).toBe("a");
  expect(pick("4", players, 0.99)).toBe("c");
  expect(pick("5", players, 0.99)).toBe("c");
  expect(pick("6", players, 0.45)).toBe("b");
  expect(pick("7", pair, 0.9)).toBe("b");
});
