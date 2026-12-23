import type { View } from "../../../logic/rules";

function smoothstep(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export type AtmosphereTargets = {
  dusk: number;
  blood: number;
  night: number;
};

// Pure curve for the last 30s of daylight -> Blood Moon warning -> night.
export function atmosphereTargets(
  v: Pick<View, "hide" | "night" | "change" | "time" | "dayDuration" | "map">,
): AtmosphereTargets {
  if (v.hide > 0) return { dusk: 0, blood: 0, night: 0 };
  const glowScale = v.map === "glow" ? 0.45 : 1;
  if (v.change) {
    if (v.change.phase === "warning")
      return { dusk: glowScale, blood: 1, night: 0.24 };
    if (v.change.phase === "morph")
      return { dusk: 0.55 * glowScale, blood: 0.65, night: 0.82 };
    return { dusk: 0.15 * glowScale, blood: 0.18, night: 1 };
  }
  if (v.night) return { dusk: 0, blood: 0, night: 1 };
  const dayDuration = Math.max(10, v.dayDuration || 90);
  const windowSec = Math.min(30, Math.max(6, dayDuration * 0.45));
  const raw = 1 - Math.max(0, v.time) / windowSec;
  return {
    dusk: smoothstep(raw) * glowScale,
    blood: 0,
    night: 0,
  };
}
