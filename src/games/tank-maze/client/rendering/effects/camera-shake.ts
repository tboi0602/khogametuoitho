import type { Blast } from "../../../logic/types";

// Pixel offsets affect the arena only, leaving controls and scores steady.
export function fragmentShake(blasts: readonly Blast[], animate: boolean, reducedMotion: boolean) {
  if (!animate || reducedMotion) return { x: 0, y: 0 };
  let x = 0, y = 0;
  for (const blast of blasts) {
    if (!blast.fragments || blast.age >= .28) continue;
    const strength = 3 * (1 - blast.age / .28) ** 2;
    x += Math.cos(blast.age * 125 + blast.id) * strength;
    y += Math.sin(blast.age * 155 + blast.id * 2) * strength;
  }
  return { x: Math.max(-4, Math.min(4, x)), y: Math.max(-4, Math.min(4, y)) };
}
