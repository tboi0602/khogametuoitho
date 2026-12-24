"use client";

import { useEffect, useRef } from "react";
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Op } from "../../logic/canvas-ops";
import { replayOps } from "./render/replay";

/** A finished drawing. Never accepts input. */
export function DrawingCanvas({ ops, label }: { ops: readonly Op[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d", { willReadFrequently: true });
    if (ctx) replayOps(ctx, ops);
  }, [ops]);
  return (
    <canvas ref={ref} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} role="img" aria-label={label}
      style={{ display: "block", width: "100%", height: "auto", background: "#fff" }} />
  );
}
