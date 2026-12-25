import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../../logic/canvas-ops";
import { stitchedHeight } from "../drawing/render/stitch";
import { createCanvas, drawSlide, HEADING_RATIO, MAT } from "./draw-slide";
import { saveFile } from "./save-file";
import { fileName, type Slide } from "./slides";

const COLUMN = 640;
const GAP = 20;
/** iOS refuses larger canvases. */
const MAX_PIXELS = 16_000_000;

const slideHeight = (slide: Slide) =>
  COLUMN * (HEADING_RATIO + (slide.kind === "drawing" ? stitchedHeight(slide.parts.length, slide.partHeight ?? CANVAS_HEIGHT) / CANVAS_WIDTH : 0.22));

export function albumSize(columns: readonly Slide[][]): { width: number; height: number; scale: number } {
  const width = columns.length * (COLUMN + GAP) + GAP;
  const height = Math.max(...columns.map((slides) => slides.reduce((sum, s) => sum + slideHeight(s) + GAP, GAP)));
  return { width, height, scale: Math.min(1, Math.sqrt(MAX_PIXELS / (width * height))) };
}

/** One column per story, read top to bottom. */
export async function saveAlbumImage(columns: readonly Slide[][], title: string): Promise<void> {
  const { width, height, scale } = albumSize(columns);
  const [canvas, ctx] = createCanvas(Math.floor(width * scale), Math.floor(height * scale));
  ctx.scale(scale, scale);
  ctx.fillStyle = MAT;
  ctx.fillRect(0, 0, width, height);
  columns.forEach((slides, column) => {
    let y = GAP;
    for (const slide of slides) {
      drawSlide(ctx, slide, GAP + column * (COLUMN + GAP), y, COLUMN, slideHeight(slide));
      y += slideHeight(slide) + GAP;
    }
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("Image export failed");
  saveFile(blob, fileName(title, "png"));
}
