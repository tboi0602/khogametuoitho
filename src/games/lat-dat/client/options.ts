import { defaultLook, parseLook, type Look } from "../logic/look";

/** Personal, per-device choices (not match rules): how your doll looks. */
export type LatDatOptions = { look: Look };

export const defaultOptions: LatDatOptions = { look: defaultLook() };

const KEY = "lat-dat:look";

export function loadLook(): Look | null {
  try {
    return parseLook(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return null;
  }
}

export function saveLook(look: Look) {
  try {
    localStorage.setItem(KEY, JSON.stringify(look));
  } catch { /* Private mode: the choice just isn't remembered. */ }
}
