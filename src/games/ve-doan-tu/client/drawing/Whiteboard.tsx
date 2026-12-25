"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BRUSH_SIZES,
  CANVAS_HEIGHT, STITCH_HEIGHT,
  CANVAS_WIDTH,
  MAX_POINTS_PER_OP,
  resolveColor,
  type BrushSize,
  type ColorRef,
  type DrawTool,
  type Op,
} from "../../logic/canvas-ops";
import { cue } from "../audio/game-audio";
import styles from "./board.module.css";
import { applySingleOp, clearCanvas, drawShape, type Seam, type StrokeCursor } from "./render/draw-op";
import { replayOps } from "./render/replay";
import { Toolbar } from "./toolbar/Toolbar";

type Props = {
  ops: readonly Op[];
  canDraw: boolean;
  onEmitOps: (ops: Op[]) => void;
  /** Batch strokes for longer when nobody is watching them live. */
  flushMs?: number;
  /** Line under a board that cannot be drawn on. */
  status: string;
  /** Shown beside the colours while drawing. */
  action?: ReactNode;
  /** Stitched pictures: the end of the part above. Must not change while mounted. */
  seam?: Seam;
  /** Stitched pictures: someone continues below this part. */
  continues?: boolean;
  stitched?: boolean;
};

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function Whiteboard({ ops, canDraw, onEmitOps, flushMs = 32, status, action, seam = null, continues = false, stitched = false }: Props) {
  const height = stitched ? STITCH_HEIGHT : CANVAS_HEIGHT;
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);

  const [tool, setTool] = useState<DrawTool>("pen");
  const [color, setColor] = useState<ColorRef>(0);
  const [size, setSize] = useState<BrushSize>(8);

  // Track how many ops from `ops` have already been painted onto `baseRef`
  const paintedCountRef = useRef(0);
  const cursorRef = useRef<StrokeCursor | null>(null);
  const prevOpsRef = useRef<readonly Op[]>([]);

  // Active pointer stroke/shape state
  const activePointerId = useRef<number | null>(null);
  const strokeLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const shapeStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pendingDeltas = useRef<number[]>([]);
  const flushTimer = useRef<number | undefined>(undefined);
  const localAppliedRef = useRef(0);

  // Paint incoming ops incrementally (or full replay on undo/clear/reset)
  useEffect(() => {
    const canvas = baseRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const prev = prevOpsRef.current;
    prevOpsRef.current = ops;

    // Detect if ops were reset (new turn) or shrunk
    if (ops.length < paintedCountRef.current || (ops.length > 0 && prev.length > 0 && ops[0] !== prev[0])) {
      cursorRef.current = replayOps(ctx, ops, seam);
      paintedCountRef.current = ops.length;
      localAppliedRef.current = ops.length;
      return;
    }

    if (ops.length === 0 && paintedCountRef.current === 0) {
      clearCanvas(ctx, seam);
      return;
    }

    // Check if any newly added op is an undo ("u") -> full replay
    let needsReplay = false;
    for (let i = paintedCountRef.current; i < ops.length; i++) {
      if (ops[i][0] === "u") {
        needsReplay = true;
        break;
      }
    }

    if (needsReplay) {
      cursorRef.current = replayOps(ctx, ops, seam);
      paintedCountRef.current = ops.length;
      localAppliedRef.current = ops.length;
      return;
    }

    // Apply only unseen ops (skipping ops already painted locally by drawer)
    const startIdx = Math.max(paintedCountRef.current, localAppliedRef.current);
    for (let i = startIdx; i < ops.length; i++) {
      cursorRef.current = applySingleOp(ctx, ops[i], i, cursorRef.current, seam);
    }
    paintedCountRef.current = ops.length;
    if (localAppliedRef.current <= ops.length) {
      localAppliedRef.current = ops.length;
    }
  }, [ops, seam]);

  const flushPendingDeltas = useCallback(() => {
    window.clearTimeout(flushTimer.current);
    flushTimer.current = undefined;
    const deltas = pendingDeltas.current;
    if (deltas.length === 0) return;
    pendingDeltas.current = [];

    overlayRef.current?.getContext("2d")?.clearRect(0, 0, CANVAS_WIDTH, height);
    const out: Op[] = [];
    for (let i = 0; i < deltas.length; i += MAX_POINTS_PER_OP * 2) {
      out.push(["p", ...deltas.slice(i, i + MAX_POINTS_PER_OP * 2)]);
    }
    if (out.length > 0) {
      const ctx = baseRef.current?.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        for (const op of out) {
          cursorRef.current = applySingleOp(ctx, op, localAppliedRef.current++, cursorRef.current, seam);
        }
      }
      onEmitOps(out);
    }
  }, [height, onEmitOps, seam]);

  useEffect(() => {
    return () => window.clearTimeout(flushTimer.current);
  }, []);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = baseRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_WIDTH);
    const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * height);
    return {
      x: Math.max(0, Math.min(CANVAS_WIDTH, x)),
      y: Math.max(0, Math.min(height, y)),
    };
  };

  const emitImmediate = useCallback(
    (op: Op) => {
      const ctx = baseRef.current?.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        if (op[0] === "u") {
          const next = [...ops, op];
          cursorRef.current = replayOps(ctx, next, seam);
          localAppliedRef.current = next.length;
        } else {
          cursorRef.current = applySingleOp(ctx, op, localAppliedRef.current++, cursorRef.current, seam);
        }
      }
      onEmitOps([op]);
    },
    [onEmitOps, ops, seam],
  );

  // Keyboard shortcuts for drawer (when not focused in an input)
  useEffect(() => {
    if (!canDraw) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (ops.length > 0) emitImmediate(["u"]);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === "b") setTool("pen");
      else if (k === "e") setTool("eraser");
      else if (k === "g") setTool("fill");
      else if (k === "l") setTool("line");
      else if (k === "r") setTool("rect");
      else if (k === "o") setTool("ellipse");
      else if (k === "s") setTool("spray");
      else if (k === "i") setTool("pipette");
      else if (k === "[") {
        setSize((cur) => BRUSH_SIZES[Math.max(0, BRUSH_SIZES.indexOf(cur) - 1)] ?? cur);
      } else if (k === "]") {
        setSize((cur) => BRUSH_SIZES[Math.min(BRUSH_SIZES.length - 1, BRUSH_SIZES.indexOf(cur) + 1)] ?? cur);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canDraw, emitImmediate, ops.length]);

  const clearOverlay = () => {
    const octx = overlayRef.current?.getContext("2d");
    if (octx) octx.clearRect(0, 0, CANVAS_WIDTH, height);
  };

  const constrainEnd = (sx: number, sy: number, ex: number, ey: number, shift: boolean) => {
    if (!shift) return { x: ex, y: ey };
    const dx = ex - sx;
    const dy = ey - sy;
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x: Math.max(0, Math.min(CANVAS_WIDTH, sx + Math.sign(dx || 1) * side)),
      y: Math.max(0, Math.min(height, sy + Math.sign(dy || 1) * side)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || (e.pointerType === "mouse" && e.button !== 0)) return;
    const pt = toCanvasCoords(e);

    if (tool === "pipette") {
      const ctx = baseRef.current?.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        const px = ctx.getImageData(
          Math.min(CANVAS_WIDTH - 1, pt.x),
          Math.min(height - 1, pt.y),
          1,
          1,
        ).data;
        setColor(rgbToHex(px[0], px[1], px[2]));
        setTool("pen");
      }
      return;
    }

    cue("pencil");
    if (tool === "fill") {
      emitImmediate(["f", color, Math.min(CANVAS_WIDTH - 1, pt.x), Math.min(height - 1, pt.y)]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;

    if (tool === "line" || tool === "rect" || tool === "ellipse") {
      shapeStart.current = pt;
      return;
    }

    strokeLast.current = pt;
    pendingDeltas.current = [];
    emitImmediate(["b", tool, color, size, pt.x, pt.y]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || activePointerId.current !== e.pointerId) return;
    cue("pencil");
    const pt = toCanvasCoords(e);

    if (tool === "line" || tool === "rect" || tool === "ellipse") {
      const end = constrainEnd(shapeStart.current.x, shapeStart.current.y, pt.x, pt.y, e.shiftKey);
      const octx = overlayRef.current?.getContext("2d");
      if (octx) {
        octx.clearRect(0, 0, CANVAS_WIDTH, height);
        drawShape(
          octx,
          tool,
          resolveColor(color),
          size,
          shapeStart.current.x,
          shapeStart.current.y,
          end.x,
          end.y,
        );
      }
      return;
    }

    const dx = pt.x - strokeLast.current.x;
    const dy = pt.y - strokeLast.current.y;
    if (dx * dx + dy * dy < 4) return;
    strokeLast.current = pt;
    pendingDeltas.current.push(dx, dy);
    // Preview the unflushed tail on the overlay immediately. Commit the same
    // batched operation on both boards so their final pixels stay identical.
    const overlay = overlayRef.current?.getContext("2d");
    if (overlay) {
      overlay.clearRect(0, 0, CANVAS_WIDTH, height);
      applySingleOp(overlay, ["p", ...pendingDeltas.current], localAppliedRef.current, cursorRef.current, seam);
    }

    if (pendingDeltas.current.length >= MAX_POINTS_PER_OP * 2) {
      flushPendingDeltas();
    } else if (flushTimer.current === undefined) {
      flushTimer.current = window.setTimeout(flushPendingDeltas, flushMs);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (tool === "line" || tool === "rect" || tool === "ellipse") {
      const pt = toCanvasCoords(e);
      const end = constrainEnd(shapeStart.current.x, shapeStart.current.y, pt.x, pt.y, e.shiftKey);
      clearOverlay();
      emitImmediate(["s", tool, color, size, shapeStart.current.x, shapeStart.current.y, end.x, end.y]);
      return;
    }

    flushPendingDeltas();
  };

  return (
    <div className={`${styles.board} ${canDraw ? "" : styles.watching}`}>
      <div className={styles.sheet} style={{ aspectRatio: `${CANVAS_WIDTH} / ${height}` }}>
        <canvas
          ref={baseRef}
          width={CANVAS_WIDTH}
          height={height}
          className={styles.base}
        />
        <canvas
          ref={overlayRef}
          width={CANVAS_WIDTH}
          height={height}
          className={`${styles.overlay} ${canDraw ? styles.drawable : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
        {seam && <div className={`${styles.seam} ${styles.above}`}><span>Người trước vẽ tới đây</span></div>}
        {continues && <div className={`${styles.seam} ${styles.below}`}><span>Người sau chỉ thấy phần dưới vạch</span></div>}
      </div>
      {canDraw ? (
        <Toolbar
          tool={tool}
          color={color}
          size={size}
          canUndo={ops.length > 0}
          onTool={setTool}
          onColor={setColor}
          onSize={setSize}
          onUndo={() => emitImmediate(["u"])}
          onClear={() => emitImmediate(["c"])}
          action={action}
        />
      ) : <p className={styles.status} role="status">{status}</p>}
    </div>
  );
}
