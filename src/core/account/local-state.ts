/** What this browser remembers about the signed-in account. No password or session token. */
import { fingerprint, type Values } from "./sync-plan";
import type { Profile } from "./contracts";

const KEY = "kgt:account:v1";
export const CHANGED_EVENT = "kgt-account";

export type AccountState = {
  profile: Profile;
  /** Fingerprints of saved game data as last synced. */
  base: Values;
  /** Fingerprints of drawings the account already holds. */
  drawings: Values;
};

export function readState(): AccountState | null {
  try {
    const state = JSON.parse(localStorage.getItem(KEY) ?? "null") as AccountState | null;
    return state?.profile?.username && state.base && state.drawings ? state : null;
  } catch {
    return null;
  }
}

export function writeState(state: AccountState | null) {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch { /* Storage may be disabled or full. */ }
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

type Drawing = {
  id: string; word: string; guess?: string; ops: readonly unknown[]; parts?: readonly (readonly unknown[])[];
};

export const drawingFingerprint = (drawing: Drawing) =>
  fingerprint(JSON.stringify([drawing.word, drawing.guess ?? "", drawing.ops, drawing.parts ?? null]));

/** A signed-in browser only drops a drawing once the account has that exact copy. */
export function safeToForget(drawing: Drawing) {
  const state = readState();
  return !state || state.drawings[drawing.id] === drawingFingerprint(drawing);
}
