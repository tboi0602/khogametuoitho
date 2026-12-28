import { expect, it } from "vitest";
import { mergeHushes } from "./dub-mixer";

it("hushes overlapping lines as one stretch", () => {
  expect(mergeHushes([{ start: 4, end: 6 }, { start: 1, end: 3 }, { start: 2, end: 5 }, { start: 8, end: 9 }]))
    .toEqual([{ start: 1, end: 6 }, { start: 8, end: 9 }]);
});
