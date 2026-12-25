import { CANVAS_HEIGHT, CANVAS_WIDTH, SEAM_HEIGHT, type Op } from "../../../logic/canvas-ops";
import { replayOps } from "./replay";

const STEP = CANVAS_HEIGHT - SEAM_HEIGHT;

/** Height of a picture made of `parts` overlapping boards. */
export const stitchedHeight = (parts: number) => CANVAS_HEIGHT + Math.max(0, parts - 1) * STEP;

function board(): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

function seamOf(part: HTMLCanvasElement): HTMLCanvasElement {
  const seam = document.createElement("canvas");
  seam.width = CANVAS_WIDTH;
  seam.height = SEAM_HEIGHT;
  seam.getContext("2d")?.drawImage(part, 0, -STEP);
  return seam;
}

/** Paints parts one after another, exactly as their artists saw them. */
function paintParts(parts: readonly (readonly Op[])[], onPart: (part: HTMLCanvasElement, index: number) => void): HTMLCanvasElement | null {
  const ctx = board();
  let seam: HTMLCanvasElement | null = null;
  parts.forEach((ops, index) => {
    replayOps(ctx, ops, seam);
    onPart(ctx.canvas, index);
    seam = seamOf(ctx.canvas);
  });
  // Phones keep canvas memory until it is released.
  ctx.canvas.width = ctx.canvas.height = 0;
  return seam;
}

/** The strip handed to whoever draws the next part. */
export const seamAfter = (parts: readonly (readonly Op[])[]) => paintParts(parts, () => {});

/** Draws the whole picture, or only its last part, into a box `width` wide. */
export function drawParts(ctx: CanvasRenderingContext2D, parts: readonly (readonly Op[])[], x: number, y: number, width: number, lastOnly = false): void {
  const scale = width / CANVAS_WIDTH;
  paintParts(parts, (part, index) => {
    if (lastOnly && index < parts.length - 1) return;
    ctx.drawImage(part, x, y + (lastOnly ? 0 : index * STEP * scale), width, CANVAS_HEIGHT * scale);
  });
}
