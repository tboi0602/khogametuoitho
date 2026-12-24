import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../../logic/canvas-ops";
import { replayOps } from "../drawing/render/replay";
import type { Slide } from "./slides";

const INK = "#1f1d2b";
export const PAPER = "#f7f0dd";
const ACCENT = "#ffc93c";
/** Share of a slide's width used by its heading. */
export const HEADING_RATIO = 0.1;

const font = (weight: number, px: number) =>
  `${weight} ${Math.round(px)}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  return [canvas, ctx];
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && ctx.measureText(joined).width <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** Draw one slide into the given box. */
export function drawSlide(ctx: CanvasRenderingContext2D, slide: Slide, x: number, y: number, width: number, height: number): void {
  const heading = width * HEADING_RATIO;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = slide.kind === "text" ? ACCENT : INK;
  ctx.fillRect(x, y, width, heading);
  ctx.fillStyle = slide.kind === "text" ? INK : "#ffffff";
  ctx.font = font(800, heading * 0.42);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(slide.heading, x + width / 2, y + heading / 2, width * 0.94);

  const top = y + heading;
  const room = height - heading;
  if (slide.kind === "drawing") {
    const [board] = createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
    const boardCtx = board.getContext("2d", { willReadFrequently: true })!;
    replayOps(boardCtx, slide.ops);
    const scale = Math.min(width / CANVAS_WIDTH, room / CANVAS_HEIGHT);
    const w = CANVAS_WIDTH * scale;
    const h = CANVAS_HEIGHT * scale;
    ctx.drawImage(board, x + (width - w) / 2, top + (room - h) / 2, w, h);
    // Phones keep canvas memory until it is released.
    board.width = board.height = 0;
  } else {
    let size = Math.min(width * 0.1, room * 0.36);
    ctx.font = font(900, size);
    let lines = wrapLines(ctx, slide.text, width * 0.88);
    while (lines.length * size * 1.2 > room * 0.9 && size > 12) {
      size *= 0.85;
      ctx.font = font(900, size);
      lines = wrapLines(ctx, slide.text, width * 0.88);
    }
    ctx.fillStyle = INK;
    lines.forEach((line, i) => ctx.fillText(line, x + width / 2,
      top + room / 2 + (i - (lines.length - 1) / 2) * size * 1.2, width * 0.94));
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, width / 200);
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}
