import { describe, expect, it } from "vitest";
import { CANVAS_HEIGHT, CANVAS_WIDTH, parseOp, resolveColor } from "./canvas-ops";

describe("ve-doan-tu canvas-ops", () => {
  it("parses and clamps valid stroke, shape, fill, undo and clear ops", () => {
    expect(parseOp(["b", "pen", 0, 8, -10, 9999])).toEqual([
      "b",
      "pen",
      0,
      8,
      0,
      CANVAS_HEIGHT,
    ]);
    expect(parseOp(["p", 5, -3, 12, 4])).toEqual(["p", 5, -3, 12, 4]);
    expect(parseOp(["s", "rect", "#ff00aa", 14, 10, 20, 2000, 300])).toEqual([
      "s",
      "rect",
      "#ff00aa",
      14,
      10,
      20,
      CANVAS_WIDTH,
      300,
    ]);
    expect(parseOp(["f", 4, 100, 200])).toEqual(["f", 4, 100, 200]);
    expect(parseOp(["u"])).toEqual(["u"]);
    expect(parseOp(["c"])).toEqual(["c"]);
  });

  it("rejects malformed ops, invalid colors and oversized point batches", () => {
    expect(parseOp(["b", "unknown", 0, 8, 10, 10])).toBeNull();
    expect(parseOp(["b", "pen", 999, 8, 10, 10])).toBeNull();
    expect(parseOp(["b", "pen", "red", 8, 10, 10])).toBeNull();
    expect(parseOp(["p", 1, 2, 3])).toBeNull(); // odd coords
    expect(parseOp(["p", ...Array(130).fill(1)])).toBeNull(); // > 64 points
    expect(resolveColor(0)).toBe("#1a1a1a");
    expect(resolveColor("#12ab34")).toBe("#12ab34");
  });
});
