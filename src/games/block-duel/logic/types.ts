import type { Kind } from "./pieces";

export const WIDTH = 10, HIDDEN = 4, HEIGHT = 24;
export const LOCK_DELAY = .5, LOCK_RESETS = 15;
export type Piece = { kind: Kind; x: number; y: number; rotation: number };
export type Block = Kind | "G";
export type Action = "start" | "pause" | "restart" | "left" | "right" | "down" | "sonic" | "drop" | "cw" | "ccw" | "rotate180" | "hold";
export type Drill = "none" | "t-double" | "l-double" | "j-double" | "z-double";
export type Settings = { mode: "practice" | "sprint" | "versus"; seed: number; drill?: Drill };
export type Rotation = { kick: number; halfTurn: boolean };
export type Spin = { kind: Kind; mini: boolean };
export type ClearEvent = {
  id: number; at: number; lines: number; spin: Spin | null;
  combo: number; backToBack: number; bonus: boolean; perfect: boolean; points: number;
};
export type State = {
  board: (Block | null)[][]; active: Piece; queue: Kind[]; held: Kind | null; heldUsed: boolean;
  status: "ready" | "playing" | "paused" | "won" | "lost";
  elapsed: number; gravity: number; grounded: number; resets: number; lowest: number;
  lines: number; score: number; pieces: number; rng: number; settings: Settings;
  rotation: Rotation | null; combo: number; backToBack: number; lastClear: ClearEvent | null;
};
