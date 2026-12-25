import type { WordCategoryId } from "./categories";

export type WordLevel = 1 | 2;

export type WordEntry = {
  /** Display Vietnamese word, e.g. "bánh chưng" */
  t: string;
  /** Category ID */
  c: WordCategoryId | "custom";
  /** 1 = easy, 2 = medium */
  l: WordLevel;
  /** Optional accepted aliases */
  a?: readonly string[];
};

export type WordPack = {
  pack: string;
  words: readonly WordEntry[];
};

export type WordPackMeta = {
  id: string;
  file: string;
  words: number;
  added: string;
};

export type WordManifest = {
  schema: 1;
  packs: readonly WordPackMeta[];
};

export type UsedWordStoreData = {
  v: 1;
  /** Map of short wordId -> timestamp (ms) when played */
  ids: Record<string, number>;
};

/** Deterministic compact ID for a word entry based on folded text (FNV-1a 32-bit hex). */
export function wordId(foldedText: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < foldedText.length; i++) {
    hash ^= foldedText.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
