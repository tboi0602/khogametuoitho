"use client";

import { useEffect, useState } from "react";

/** Whole seconds left, counted locally from the latest snapshot. */
export function useCountdown(endsInMs: number | null, receivedAt: number): number | null {
  const [now, setNow] = useState(0);
  const running = endsInMs !== null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);
  if (endsInMs === null) return null;
  return Math.max(0, Math.ceil((endsInMs - Math.max(0, now - receivedAt)) / 1000));
}
