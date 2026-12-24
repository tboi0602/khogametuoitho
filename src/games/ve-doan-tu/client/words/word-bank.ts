import type { RulesConfig } from "../../logic/types";
import { buildPool } from "../../logic/words/pool";
import type { WordEntry, WordManifest, WordPack } from "../../logic/words/types";
import { readUsedWords, recycleUsedWords } from "./used-store";

const MANIFEST_URL = "/games/ve-doan-tu/words/manifest.json";
const PACK_BASE = "/games/ve-doan-tu/words/";

const packCache = new Map<string, readonly WordEntry[]>();

const FALLBACK_WORDS: readonly WordEntry[] = [
  { t: "con mèo", c: "dong-vat", l: 1 },
  { t: "con chó", c: "dong-vat", l: 1 },
  { t: "quả táo", c: "thuc-vat", l: 1 },
  { t: "mặt trời", c: "thien-nhien", l: 1 },
  { t: "ngôi nhà", c: "dia-diem", l: 1 },
  { t: "xe đạp", c: "phuong-tien", l: 1 },
  { t: "phở bò", c: "do-an-viet", l: 1 },
  { t: "bánh chưng", c: "van-hoa-viet", l: 1 },
  { t: "cây bút", c: "truong-hoc", l: 1 },
  { t: "bóng đá", c: "the-thao", l: 1 },
  { t: "đàn ghi ta", c: "nhac-cu", l: 1 },
  { t: "trà sữa", c: "do-uong", l: 1 },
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
