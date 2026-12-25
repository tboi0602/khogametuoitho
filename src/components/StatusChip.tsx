"use client";
import { useEffect, useState } from "react";
import { frameCounter, pingQuality } from "@/core/diagnostics/fps-status";
import { FullscreenPortal } from "./FullscreenPortal";

/** A small "60fps - 100ms" pill floating in the bottom left corner; it takes no room. */
export function StatusChip({ ms }: { ms: number | null }) {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    const tick = frameCounter();
    let frame = requestAnimationFrame(function draw(now) {
      const next = tick(now);
      if (next !== null) setFps(next);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  if (fps === null && ms === null) return null;
  return (
    <FullscreenPortal>
      <span className="status-chip">
        {fps !== null && <b className="status-fps">{fps}fps</b>}
        {fps !== null && ms !== null && " - "}
        {ms !== null && <b data-quality={pingQuality(ms)}>{ms}ms</b>}
      </span>
    </FullscreenPortal>
  );
}
