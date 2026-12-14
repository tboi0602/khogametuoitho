import { expect, it } from "vitest";
import { stepRange, hearing } from "./hearing";
it("uses one deer range for all deer, including NPCs", () => {
  expect([
    stepRange(false, false),
    stepRange(false, true),
    stepRange(true, false),
    stepRange(true, true),
    hearing.eat,
    hearing.door,
  ]).toEqual([8, 16, 12, 20, 6, 13]);
});
