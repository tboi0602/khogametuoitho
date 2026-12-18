import { describe, expect, it } from "vitest";
import { buildPool, drawChoices, entryId, recycleOldest } from "./pool";
import type { WordEntry } from "./types";

const SAMPLE: WordEntry[] = [
  { t: "con mèo", c: "dong-vat", l: 1 },
  { t: "con chó", c: "dong-vat", l: 1 },
  { t: "cá ngựa", c: "dong-vat", l: 2 },
  { t: "phở bò", c: "do-an-viet", l: 1 },
  { t: "bánh chưng", c: "van-hoa-viet", l: 2 },
];

describe("ve-doan-tu word pool", () => {
  it("filters by category, level and excludes used words", () => {
    const used = new Set([entryId(SAMPLE[0])]);
    const pool = buildPool(SAMPLE, {
      categories: ["dong-vat", "do-an-viet"],
      level: "easy",
      usedIds: used,
    });
    expect(pool.map((w) => w.t)).toEqual(["con chó", "phở bò"]);
  });

  it("supports custom-only mode", () => {
    const pool = buildPool(SAMPLE, {
      categories: ["dong-vat"],
      level: "mixed",
      usedIds: new Set(),
      customWords: ["cái cốc", "quả bóng", "cái cốc"],
      customMode: "only",
    });
    expect(pool.map((w) => w.t)).toEqual(["cái cốc", "quả bóng"]);
  });

  it("draws distinct choices deterministically", () => {
    const picked = drawChoices(SAMPLE, 3, () => 0.5);
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((w) => w.t)).size).toBe(3);
  });

  it("recycles the oldest 30% of used words", () => {
    const used = { a: 100, b: 200, c: 300, d: 400, e: 500, f: 600, g: 700, h: 800, i: 900, j: 1000 };
    const next = recycleOldest(used, 0.3);
    expect(Object.keys(next)).toEqual(["d", "e", "f", "g", "h", "i", "j"]);
  });
});
