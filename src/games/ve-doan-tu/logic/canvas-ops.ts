export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 768;
/** Stitched pictures: the bottom quarter of a part is the top of the next one. */
export const STITCH_HEIGHT = CANVAS_HEIGHT / 2;

/** 24-color curated palette (high-contrast, friendly for drawing on white). */
export const PALETTE = [
  "#1a1a1a", "#666666", "#b3b3b3", "#ffffff",
  "#e53935", "#ff7043", "#fb8c00", "#fdd835",
  "#c0ca33", "#43a047", "#00897b", "#00acc1",
  "#1e88e5", "#3949ab", "#8e24aa", "#d81b60",
  "#f48fb1", "#ffab91", "#ffe082", "#a5d6a7",
  "#80deea", "#90caf9", "#ce93d8", "#795548",
] as const;

export const BRUSH_SIZES = [2, 4, 8, 14, 24, 40] as const;
export type BrushSize = (typeof BRUSH_SIZES)[number];

export type ColorRef = number | string;

export type DrawTool =
  | "pen"
  | "eraser"
  | "fill"
  | "line"
  | "rect"
  | "ellipse"
  | "spray"
  | "pipette";

export type Op =
  | ["b", "pen" | "eraser" | "spray", ColorRef, number, number, number]
  | ["p", ...number[]]
  | ["s", "line" | "rect" | "ellipse", ColorRef, number, number, number, number, number]
  | ["f", ColorRef, number, number]
  | ["u"]
  | ["c"];

export const MAX_POINTS_PER_OP = 64;
export const MAX_OPS_PER_TURN = 6000;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidColorRef(value: unknown): value is ColorRef {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 0 && value < PALETTE.length;
  }
  return typeof value === "string" && HEX_COLOR_RE.test(value);
}

export function resolveColor(ref: ColorRef): string {
  if (typeof ref === "number") return PALETTE[ref] ?? "#1a1a1a";
  return HEX_COLOR_RE.test(ref) ? ref : "#1a1a1a";
}

function clampCoord(n: number, max: number): number {
  return Math.max(0, Math.min(max, Math.round(n)));
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function parseOp(raw: unknown): Op | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const tag = raw[0];
  if (tag === "u" && raw.length === 1) return ["u"];
  if (tag === "c" && raw.length === 1) return ["c"];

  if (tag === "b" && raw.length === 6) {
    const [, tool, color, size, x, y] = raw;
    if (tool !== "pen" && tool !== "eraser" && tool !== "spray") return null;
    if (!isValidColorRef(color) || !isFiniteNum(size) || !isFiniteNum(x) || !isFiniteNum(y)) {
      return null;
    }
    const clampedSize = Math.max(1, Math.min(48, Math.round(size)));
    return ["b", tool, color, clampedSize, clampCoord(x, CANVAS_WIDTH), clampCoord(y, CANVAS_HEIGHT)];
  }

  if (tag === "p" && raw.length >= 3 && raw.length <= 1 + MAX_POINTS_PER_OP * 2 && raw.length % 2 === 1) {
    const coords: number[] = [];
    for (let i = 1; i < raw.length; i++) {
      if (!isFiniteNum(raw[i])) return null;
      coords.push(Math.max(-CANVAS_WIDTH, Math.min(CANVAS_WIDTH, Math.round(raw[i] as number))));
    }
    return ["p", ...coords];
  }

  if (tag === "s" && raw.length === 8) {
    const [, shape, color, size, x1, y1, x2, y2] = raw;
    if (shape !== "line" && shape !== "rect" && shape !== "ellipse") return null;
    if (
      !isValidColorRef(color) ||
      !isFiniteNum(size) ||
      !isFiniteNum(x1) ||
      !isFiniteNum(y1) ||
      !isFiniteNum(x2) ||
      !isFiniteNum(y2)
    ) {
      return null;
    }
    const clampedSize = Math.max(1, Math.min(48, Math.round(size)));
    return [
      "s",
      shape,
      color,
      clampedSize,
      clampCoord(x1, CANVAS_WIDTH),
      clampCoord(y1, CANVAS_HEIGHT),
      clampCoord(x2, CANVAS_WIDTH),
      clampCoord(y2, CANVAS_HEIGHT),
    ];
  }

  if (tag === "f" && raw.length === 4) {
    const [, color, x, y] = raw;
    if (!isValidColorRef(color) || !isFiniteNum(x) || !isFiniteNum(y)) return null;
    return ["f", color, clampCoord(x, CANVAS_WIDTH - 1), clampCoord(y, CANVAS_HEIGHT - 1)];
  }

  return null;
}
