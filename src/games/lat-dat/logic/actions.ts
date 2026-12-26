import { parseLook, type Look } from "./look";

/** Compact per-frame control packet; guests send it ~30 times a second. */
export type InputAction = { type: "input"; seq?: number; mx: number; mz: number; yaw: number; pitch: number; l: boolean; r: boolean; j: boolean; s?: boolean; c?: boolean };
export type Action = InputAction | { type: "look"; look: Look } | { type: "escape" };

export const PITCH_MIN = -1.05;
export const PITCH_MAX = 0.95;

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const unit = (n: number) => Math.max(-1, Math.min(1, n));

export function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (a.type === "escape") return { type: "escape" };
  if (a.type === "look") {
    const look = parseLook(a.look);
    return look ? { type: "look", look } : null;
  }
  if (a.type !== "input") return null;
  if (!finite(a.mx) || !finite(a.mz) || !finite(a.yaw) || !finite(a.pitch)) return null;
  if (typeof a.l !== "boolean" || typeof a.r !== "boolean" || typeof a.j !== "boolean") return null;
  return {
    type: "input",
    ...(typeof a.seq === "number" && Number.isSafeInteger(a.seq) && a.seq > 0 ? {seq:a.seq} : {}),
    mx: unit(a.mx),
    mz: unit(a.mz),
    yaw: Math.atan2(Math.sin(a.yaw), Math.cos(a.yaw)),
    pitch: Math.max(PITCH_MIN, Math.min(PITCH_MAX, a.pitch)),
    l: a.l,
    r: a.r,
    j: a.j,
    ...(typeof a.s === "boolean" ? { s: a.s } : {}),
    ...(typeof a.c === "boolean" ? { c: a.c } : {}),
  };
}
