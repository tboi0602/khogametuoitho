import { expect, it } from "vitest";
import { CANVAS_HEIGHT } from "../../../logic/canvas-ops";
import { stitchedHeight } from "./stitch";

it("uses half-height parts with one quarter overlap and preserves legacy albums", () => {
  expect(stitchedHeight(1)).toBe(384);
  expect(stitchedHeight(4)).toBe(384 + 3 * 288);
  expect(stitchedHeight(4, CANVAS_HEIGHT)).toBe(768 + 3 * 576);
});
