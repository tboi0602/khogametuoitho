import type { RulesConfig } from "../../logic/types";
import { buildPool } from "../../logic/words/pool";
import type { WordEntry, WordManifest, WordPack } from "../../logic/words/types";
import { readUsedWords, recycleUsedWords } from "./used-store";

const MANIFEST_URL = "/games/ve-doan-tu/words/manifest.json";
const PACK_BASE = "/games/ve-doan-tu/words/";

const packCache = new Map<string, readonly WordEntry[]>();

const FALLBACK_WORDS: readonly WordEntry[] = [
  { t: "nhảy dây", c: "ra-choi", l: 1 },
  { t: "ngủ gật", c: "ban-cuoi", l: 1 },
  { t: "bánh tráng trộn", c: "cong-truong", l: 1 },
  { t: "thả diều", c: "tro-xua", l: 1 },
  { t: "đồng hồ báo thức", c: "sang-som", l: 1 },
  { t: "cơm trắng", c: "com-nha", l: 1 },
  { t: "nồi cơm điện", c: "nau-an", l: 1 },
  { t: "trà đá", c: "giai-khat", l: 1 },
  { t: "giỏ đi chợ", c: "di-cho", l: 1 },
  { t: "quét nhà", c: "viec-nha", l: 1 },
  { t: "mất điện", c: "cup-dien", l: 1, a: ["cúp điện"] },
  { t: "con trâu", c: "ve-que", l: 1, a: ["trâu"] },
  { t: "con mèo", c: "thu-cung", l: 1, a: ["mèo"] },
  { t: "xe đạp", c: "di-duong", l: 1 },
  { t: "mặt trời", c: "troi-mua", l: 1 },
  { t: "bãi biển", c: "di-bien", l: 1 },
  { t: "ba lô du lịch", c: "cam-trai", l: 1 },
  { t: "bánh chưng", c: "tet-nha-ba", l: 1 },
  { t: "vé vào cổng", c: "hoi-cho", l: 1 },
  { t: "bánh sinh nhật", c: "sinh-nhat", l: 1, a: ["bánh kem"] },
  { t: "mất dép", c: "den-dui", l: 1 },
  { t: "khóc", c: "mat-meo", l: 1 },
  { t: "tiệm net", c: "choi-game", l: 1, a: ["quán net"] },
  { t: "bóng đá", c: "san-bong", l: 1 },
  { t: "em bé", c: "em-be", l: 1 },
  { t: "gương", c: "tiem-toc", l: 1 },
  { t: "bác sĩ", c: "di-kham", l: 1 },
  { t: "công chúa", c: "mo-dem", l: 1 },
  { t: "vali", c: "di-xa", l: 1, a: ["va li"] },
];

export type LoadedWordBank = {
  catalog: readonly WordEntry[];
  packCount: number;
};

/**
 * Fetch manifest with `no-cache` so newly deployed packs are picked up automatically,
 * then fetch each hashed pack file (long-term browser cached by hash).
 */
let catalogRequest: Promise<LoadedWordBank> | undefined;
let refreshAt = 0;

export function loadWordCatalog(): Promise<LoadedWordBank> {
  // The lounge preloads the catalog. Share it with the match and immediate
  // rematches without blocking all guests on another manifest round trip.
  if (!catalogRequest || performance.now() >= refreshAt) {
    refreshAt = performance.now() + 60_000;
    catalogRequest = fetchCatalog().then(bank => {
      if (!bank.packCount) refreshAt = 0;
      return bank;
    });
  }
  return catalogRequest;
}

async function fetchCatalog(): Promise<LoadedWordBank> {
  try {
    const signal = AbortSignal.timeout(5000);
    const res = await fetch(MANIFEST_URL, { cache: "no-cache", signal });
    if (!res.ok) return { catalog: FALLBACK_WORDS, packCount: 0 };
    const manifest = (await res.json()) as WordManifest;
    if (manifest.schema !== 1 || !Array.isArray(manifest.packs)) {
      return { catalog: FALLBACK_WORDS, packCount: 0 };
    }

    const loadedPacks = await Promise.all(
      manifest.packs.map(async (meta) => {
        const cached = packCache.get(meta.file);
        if (cached) return cached;
        const pRes = await fetch(PACK_BASE + meta.file, { signal });
        if (!pRes.ok) return [];
        const pack = (await pRes.json()) as WordPack;
        const words = Array.isArray(pack.words) ? pack.words : [];
        packCache.set(meta.file, words);
        return words;
      }),
    );

    const catalog = loadedPacks.flat();
    return {
      catalog: catalog.length > 0 ? catalog : FALLBACK_WORDS,
      packCount: manifest.packs.length,
    };
  } catch {
    return { catalog: FALLBACK_WORDS, packCount: 0 };
  }
}

/**
 * Build a playable word pool for a match, automatically recycling the oldest 30%
 * of used words if the remaining pool is too small for the match.
 */
export function prepareMatchPool(
  catalog: readonly WordEntry[],
  rules: RulesConfig,
  minNeeded: number,
): WordEntry[] {
  let used = readUsedWords();
  let pool = buildPool(catalog, {
    categories: rules.categories,
    level: rules.level,
    usedIds: new Set(Object.keys(used.ids)),
    customWords: rules.customWords,
    customMode: rules.customMode,
  });

  // Recycle oldest 30% in up to 4 passes if pool ran dry
  let guard = 0;
  while (pool.length < minNeeded && Object.keys(used.ids).length > 0 && guard < 4) {
    used = recycleUsedWords(0.3);
    pool = buildPool(catalog, {
      categories: rules.categories,
      level: rules.level,
      usedIds: new Set(Object.keys(used.ids)),
      customWords: rules.customWords,
      customMode: rules.customMode,
    });
    guard++;
  }

  return pool.length > 0 ? pool : [...FALLBACK_WORDS];
}
