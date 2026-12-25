import { expect, test } from "vitest";
import { playerCounts } from "./player-counts";

test("folds an unbroken range and lists everything else", () => {
  expect(playerCounts([2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe("2–10");
  expect(playerCounts([2, 4])).toBe("2, 4");
  expect(playerCounts([2, 3])).toBe("2, 3");
  expect(playerCounts([])).toBe("");
});
