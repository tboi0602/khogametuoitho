import { parseAction, type Action } from "../actions";

export type SoloAction =
  | (Action & { round: number })
  | { type: "ready"; round: number }
  | { type: "throw"; round: number; seq: number };

export function parseSoloAction(raw: unknown): SoloAction | null {
  const a = raw as Partial<SoloAction> | null;
  if (!a || typeof a.round !== "number" || !Number.isSafeInteger(a.round)) return null;
  if (a.type === "ready") return { type: a.type, round: a.round };
  if (a.type === "throw" && typeof a.seq === "number" && Number.isSafeInteger(a.seq) && a.seq > 0)
    return { type: a.type, round: a.round, seq: a.seq };
  const action = parseAction(raw);
  if (!action || (action.type === "input" && !action.seq)) return null;
  return { ...action, round: a.round };
}
