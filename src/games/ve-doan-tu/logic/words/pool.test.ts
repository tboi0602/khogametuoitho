import { describe, expect, it } from "vitest";
import { normalizeSettings } from "../settings";
import { ALL_CATEGORY_IDS } from "./categories";
import { buildPool, drawChoices, entryId, recycleOldest } from "./pool";
import type { WordEntry } from "./types";

const SAMPLE: WordEntry[] = [
  { t: "con mèo", c: "thu-cung", l: 1 },
  { t: "con chó", c: "thu-cung", l: 1 },
  { t: "cá ngựa", c: "thu-cung", l: 2 },
  { t: "phở bò", c: "com-nha", l: 1 },
  { t: "bánh chưng", c: "tet-nha-ba", l: 2 },
];

describe("ve-doan-tu word pool", () => {
  it("restores all topics when saved filters only contain retired categories", () => {
    const rules = normalizeSettings({ categories: ["dong-vat", "thuc-vat"], customWords: ["kẹo kéo"] });
    expect(rules.categories).toEqual(ALL_CATEGORY_IDS);
    expect(rules.customWords).toEqual(["kẹo kéo"]);
  });

  it("filters by category, level and excludes used words", () => {
    const used = new Set([entryId(SAMPLE[0])]);
    const pool = buildPool(SAMPLE, {
      categories: ["thu-cung", "com-nha"],
      level: "easy",
      usedIds: used,
    });
    expect(pool.map((w) => w.t)).toEqual(["con chó", "phở bò"]);
  });

  it("supports custom-only mode", () => {
    const pool = buildPool(SAMPLE, {
      categories: ["thu-cung"],
      level: "mixed",
      usedIds: new Set(),
      customWords: ["cái cốc", "quả bóng", "cái cốc"],
      customMode: "only",
    });
    expect(pool.map((w) => w.t)).toEqual(["cái cốc", "quả bóng"]);
    expect(pool.every((w) => w.c === "custom")).toBe(true);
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
