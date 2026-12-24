"use client";

import { useEffect, useRef } from "react";
import { CANVAS_WIDTH, type Op } from "../../logic/canvas-ops";
import { drawParts, stitchedHeight } from "./render/stitch";

/** Ten tall pictures at full size would exhaust a phone. */
const SCALE = 0.75;

/** One picture made by several people. `slots` reserves room for parts not shown yet. */
export function StitchedCanvas({ parts, slots = parts.length, label }: { parts: readonly (readonly Op[])[]; slots?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const painted = useRef("");
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    // Views arrive every second with new arrays; ops are only ever appended.
    const signature = parts.map((ops) => ops.length).join();
    if (!ctx || painted.current === signature) return;
    painted.current = signature;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    drawParts(ctx, parts, 0, 0, ctx.canvas.width);
  }, [parts]);
  return (
    <canvas ref={ref} width={CANVAS_WIDTH * SCALE} height={Math.round(stitchedHeight(slots) * SCALE)} role="img" aria-label={label}
      style={{ display: "block", width: "100%", height: "auto" }} />
  );
}
