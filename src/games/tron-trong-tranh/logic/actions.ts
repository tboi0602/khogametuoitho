import { poses } from "./doll";
import { validSkin } from "./paint/skin";
export type Action =
  | { type: "face"; turn: number }
  | { type: "stance"; pose: number }
  | { type: "pose" | "rotate" | "ready" | "again" | "lounge" }
  | { type: "paint"; skin: string; seq: number }
  | { type: "received"; id: string; seq: number }
  | {
      type: "move" | "fire";
      jump?: boolean;
      run?: boolean;
      prone?: boolean;
      crouch?: boolean;
      third?: boolean;
      yaw: number;
      pitch: number;
      dx: number;
      dz: number;
    };
export function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Action;
  switch (a.type) {
    case "face":
      return Number.isFinite(a.turn) && a.turn >= 0 && a.turn < 4 ? a : null;
    case "stance":
      return Number.isInteger(a.pose) && a.pose >= 0 && a.pose < poses.length
        ? a
        : null;
    case "ready":
    case "pose":
    case "rotate":
    case "again":
    case "lounge":
      return { type: a.type };
    case "paint":
      return validSkin(a.skin) && Number.isSafeInteger(a.seq) && a.seq > 0
        ? a
        : null;
    case "received":
      return typeof a.id === "string" && Number.isSafeInteger(a.seq) ? a : null;
    case "move":
    case "fire":
      return [a.jump, a.prone, a.run, a.crouch, a.third].every(
        (v) => v === undefined || typeof v === "boolean",
      ) &&
        [a.dx, a.dz, a.yaw, a.pitch].every(Number.isFinite) &&
        Math.abs(a.pitch) <= 1.45 &&
        Math.abs(a.yaw) < 10000 &&
        Math.hypot(a.dx, a.dz) <= 1.001
        ? a
        : null;
    default:
      return null;
  }
}
