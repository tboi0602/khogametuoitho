import { fold } from "../guess";
import type { WordCategoryId } from "./categories";
import { wordId, type WordEntry, type WordLevel } from "./types";

export type PoolFilter = {
  categories: readonly WordCategoryId[];
  level: "easy" | "mixed";
  usedIds: ReadonlySet<string>;
  customWords?: readonly string[];
  customMode?: "mix" | "only";
};

export function makeCustomEntries(raw: readonly string[]): WordEntry[] {
  const out: WordEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const t = item.trim().slice(0, 26);
    const key = fold(t);
    if (key.length < 2 || seen.has(key)) continue;
    seen.add(key);
    out.push({ t, c: "van-hoa-viet", l: 1 });
    if (out.length >= 100) break;
  }
  return out;
}

export function entryId(entry: Pick<WordEntry, "t">): string {
  return wordId(fold(entry.t));
}

export function buildPool(
  catalog: readonly WordEntry[],
  filter: PoolFilter,
): WordEntry[] {
  const catSet = new Set<string>(filter.categories);
  const custom = makeCustomEntries(filter.customWords ?? []);
  const source: WordEntry[] =
    filter.customMode === "only" && custom.length > 0
      ? custom
      : [...catalog, ...custom];

  const maxLevel: WordLevel = filter.level === "easy" ? 1 : 2;
  const out: WordEntry[] = [];
  const seen = new Set<string>();

  for (const entry of source) {
    const id = entryId(entry);
    if (seen.has(id) || filter.usedIds.has(id)) continue;
    const isCustom = filter.customMode === "only" || custom.includes(entry);
    if (!isCustom) {
      if (catSet.size > 0 && !catSet.has(entry.c)) continue;
      if (entry.l > maxLevel) continue;
    }
    seen.add(id);
    out.push(entry);
  }
  return out;
}

/** Draw up to `count` distinct entries without mutating `pool`. */
export function drawChoices(
  pool: readonly WordEntry[],
  count: number,
  random: () => number,
  excludeIds?: ReadonlySet<string>,
): WordEntry[] {
  const eligible = excludeIds
    ? pool.filter((e) => !excludeIds.has(entryId(e)))
    : [...pool];
  const n = Math.min(count, eligible.length);
  const picked: WordEntry[] = [];
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(random() * (eligible.length - i)) + i;
    [eligible[i], eligible[idx]] = [eligible[idx], eligible[i]];
    picked.push(eligible[i]);
  }
  return picked;
}

/**
 * Recycle the oldest `fraction` (default 30%) of used IDs so the pool never
 * stalls even after hundreds of games. Returns the surviving used-map.
 */
export function recycleOldest(
  used: Record<string, number>,
  fraction = 0.3,
): Record<string, number> {
  const entries = Object.entries(used);
  if (entries.length === 0) return {};
  entries.sort((a, b) => a[1] - b[1]);
  const removeCount = Math.max(1, Math.ceil(entries.length * fraction));
  const kept: Record<string, number> = {};
  for (let i = removeCount; i < entries.length; i++) {
    kept[entries[i][0]] = entries[i][1];
  }
  return kept;
}
