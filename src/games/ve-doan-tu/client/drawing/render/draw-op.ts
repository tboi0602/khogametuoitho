import {
  CANVAS_WIDTH,
  resolveColor,
  type Op,
} from "../../../logic/canvas-ops";
import { floodFillPixels, hexToRgb } from "./flood-fill";
import { drawSprayBurst } from "./spray";

export type StrokeCursor = {
  tool: "pen" | "eraser" | "spray";
  color: string;
  size: number;
  x: number;
  y: number;
  midX: number;
  midY: number;
};

export function clearCanvasWhite(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CANVAS_WIDTH, ctx.canvas.height);
  ctx.restore();
}

/** A stitched part starts with the end of the part above it, which nobody can erase. */
export type Seam = CanvasImageSource | null;

export function clearCanvas(ctx: CanvasRenderingContext2D, seam: Seam = null): void {
  clearCanvasWhite(ctx);
  if (seam) ctx.drawImage(seam, 0, 0);
}

function keepSeam(ctx: CanvasRenderingContext2D, tool: StrokeCursor["tool"], seam: Seam): void {
  if (!seam || tool !== "eraser") return;
  ctx.beginPath();
  ctx.rect(0, ctx.canvas.height / 4, CANVAS_WIDTH, ctx.canvas.height - ctx.canvas.height / 4);
  ctx.clip();
}

export function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: "line" | "rect" | "ellipse",
  color: string,
  size: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (shape === "line") {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  } else if (shape === "rect") {
    ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.max(0.5, Math.abs(x2 - x1) / 2);
    const ry = Math.max(0.5, Math.abs(y2 - y1) / 2);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Apply a single non-undo Op onto `ctx`, updating and returning `cursor` for incremental strokes.
 */
export function applySingleOp(
  ctx: CanvasRenderingContext2D,
  op: Op,
  opIndex: number,
  cursor: StrokeCursor | null,
  seam: Seam = null,
): StrokeCursor | null {
  if (op[0] === "c") {
    clearCanvas(ctx, seam);
    return null;
  }

  if (op[0] === "b") {
    const [, tool, colorRef, size, x, y] = op;
    const color = tool === "eraser" ? "#ffffff" : resolveColor(colorRef);
    if (tool === "spray") {
      drawSprayBurst(ctx, x, y, Math.max(8, size * 1.15), color, opIndex * 997 + x * 31 + y);
    } else {
      ctx.save();
      keepSeam(ctx, tool, seam);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return { tool, color, size, x, y, midX: x, midY: y };
  }

  if (op[0] === "p") {
    if (!cursor) return null;
    if (cursor.tool === "spray") {
      let cx = cursor.x;
      let cy = cursor.y;
      for (let i = 1; i < op.length; i += 2) {
        cx += op[i] as number;
        cy += op[i + 1] as number;
        drawSprayBurst(
          ctx,
          cx,
          cy,
          Math.max(8, cursor.size * 1.15),
          cursor.color,
          opIndex * 1009 + i * 37 + cx,
        );
      }
      return { ...cursor, x: cx, y: cy, midX: cx, midY: cy };
    }

    ctx.save();
    keepSeam(ctx, cursor.tool, seam);
    ctx.strokeStyle = cursor.color;
    ctx.lineWidth = cursor.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cursor.midX, cursor.midY);

    let cx = cursor.x;
    let cy = cursor.y;

    for (let i = 1; i < op.length; i += 2) {
      const nx = cx + (op[i] as number);
      const ny = cy + (op[i + 1] as number);
      const nextMidX = (cx + nx) / 2;
      const nextMidY = (cy + ny) / 2;
      ctx.quadraticCurveTo(cx, cy, nextMidX, nextMidY);
      cx = nx;
      cy = ny;
    }
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();
    return { ...cursor, x: cx, y: cy, midX: cx, midY: cy };
  }

  if (op[0] === "s") {
    const [, shape, colorRef, size, x1, y1, x2, y2] = op;
    drawShape(ctx, shape, resolveColor(colorRef), size, x1, y1, x2, y2);
    return null;
  }

  if (op[0] === "f") {
    const [, colorRef, x, y] = op;
    const img = ctx.getImageData(0, 0, CANVAS_WIDTH, ctx.canvas.height);
    if (floodFillPixels(img.data, CANVAS_WIDTH, ctx.canvas.height, x, y, hexToRgb(resolveColor(colorRef)))) {
      ctx.putImageData(img, 0, 0);
    }
    return null;
  }

  return cursor;
}
