import { parseAction, type Action } from "../actions";
import { ARTWORKS, isValidPixels } from "./museum/artworks";

export type SoloAction =
  | (Action & { round: number })
  | { type: "ready"; round: number }
  | { type: "throw"; round: number; seq: number }
  | { type: "struggle"; round: number; seq: number }
  | { type: "admire"; round: number }
  | { type: "uvToggle"; round: number }
  | { type: "search" | "nextDrawer" | "unlockGate"; round: number }
  | { type: "doorToggle"; round: number }
  | { type: "roomAction"; round: number }
  | { type: "heistStart"; round: number; artwork: number }
  | { type: "heistPhotoDone"; round: number; artwork: number }
  | { type: "heistCancel"; round: number }
  | { type: "heistPaste"; round: number; artwork: number; pixels: string }
  | { type: "artifactDone"; round: number; artwork: number }
  | { type: "artifactTrip"; round: number; artwork: number }
  | { type: "powerCut"; round: number }
  | { type: "snatchBag"; round: number; artwork: number }
  | { type: "bagAction"; round: number; artwork: number }
  | { type: "truckLoad"; round: number };

export function parseSoloAction(raw: unknown): SoloAction | null {
  const a = raw as Partial<SoloAction> | null;
  if (!a || typeof a.round !== "number" || !Number.isSafeInteger(a.round)) return null;
  if (
    a.type === "ready" ||
    a.type === "admire" ||
    a.type === "uvToggle" ||
    a.type === "search" || a.type === "nextDrawer" || a.type === "unlockGate" ||
    a.type === "doorToggle" ||
    a.type === "roomAction" ||
    a.type === "heistCancel" ||
    a.type === "powerCut" ||
    a.type === "truckLoad"
  ) {
    return { type: a.type, round: a.round };
  }
  if ((a.type === "throw" || a.type === "struggle") && typeof a.seq === "number" && Number.isSafeInteger(a.seq) && a.seq > 0) {
    return { type: a.type, round: a.round, seq: a.seq };
  }
  if (
    (a.type === "snatchBag" || a.type === "bagAction" || a.type === "heistStart" || a.type === "heistPhotoDone" || a.type === "artifactDone" || a.type === "artifactTrip") &&
    typeof a.artwork === "number" &&
    Number.isSafeInteger(a.artwork) &&
    a.artwork >= 0 &&
    a.artwork < ARTWORKS.length
  ) {
    return { type: a.type, round: a.round, artwork: a.artwork };
  }
  if (
    a.type === "heistPaste" &&
    typeof a.artwork === "number" &&
    Number.isSafeInteger(a.artwork) &&
    a.artwork >= 0 &&
    a.artwork < ARTWORKS.length &&
    isValidPixels(a.pixels)
  ) {
    return { type: "heistPaste", round: a.round, artwork: a.artwork, pixels: a.pixels };
  }
  const action = parseAction(raw);
  if (!action || (action.type === "input" && !action.seq)) return null;
  return { ...action, round: a.round };
}
