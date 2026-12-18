import { recycleOldest } from "../../logic/words/pool";
import type { UsedWordStoreData } from "../../logic/words/types";

const STORAGE_KEY = "kgt:ve-doan-tu:used:v1";

let memoryFallback: UsedWordStoreData = { v: 1, ids: {} };

export function readUsedWords(): UsedWordStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { v: 1, ids: { ...memoryFallback.ids } };
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      (parsed as { v?: unknown }).v === 1 &&
      (parsed as { ids?: unknown }).ids &&
      typeof (parsed as { ids: unknown }).ids === "object"
    ) {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(
        (parsed as { ids: Record<string, unknown> }).ids,
      )) {
        if (typeof v === "number" && Number.isFinite(v)) clean[k] = v;
      }
      memoryFallback = { v: 1, ids: clean };
      return { v: 1, ids: { ...clean } };
    }
  } catch {
    // Storage unavailable (private browsing or SSR)
  }
  return { v: 1, ids: { ...memoryFallback.ids } };
}

export function writeUsedWords(data: UsedWordStoreData): void {
  memoryFallback = { v: 1, ids: { ...data.ids } };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryFallback));
  } catch {
    // Keep in-memory fallback
  }
}

export function markWordUsed(id: string, nowMs = Date.now()): UsedWordStoreData {
  const data = readUsedWords();
  data.ids[id] = nowMs;
  writeUsedWords(data);
  return data;
}

export function resetUsedWords(): UsedWordStoreData {
  const empty: UsedWordStoreData = { v: 1, ids: {} };
  writeUsedWords(empty);
  return empty;
}

export function recycleUsedWords(fraction = 0.3): UsedWordStoreData {
  const data = readUsedWords();
  const kept = recycleOldest(data.ids, fraction);
  const next: UsedWordStoreData = { v: 1, ids: kept };
  writeUsedWords(next);
  return next;
}
