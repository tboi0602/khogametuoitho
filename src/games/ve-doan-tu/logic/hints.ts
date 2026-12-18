/**
 * Build a masked display string from a Vietnamese word and revealed character indices.
 * Spaces remain visible as visual word separators; non-space letters become "_".
 */
export function buildMask(word: string, revealed: ReadonlySet<number>): string {
  const chars = Array.from(word);
  return chars
    .map((ch, idx) => {
      if (ch === " ") return "  ";
      return revealed.has(idx) ? ch : "_";
    })
    .join(" ");
}

/** Maximum letters allowed to be revealed for a word so it never spoils the whole answer. */
export function maxRevealable(word: string, requestedHints: number): number {
  const letters = Array.from(word).filter((ch) => ch !== " ").length;
  return Math.max(0, Math.min(requestedHints, Math.floor(letters / 3)));
}

/** Pick one unrevealed letter index deterministically via `random`. */
export function pickRevealIndex(
  word: string,
  revealed: ReadonlySet<number>,
  random: () => number,
): number | null {
  const chars = Array.from(word);
  const candidates: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] !== " " && !revealed.has(i)) candidates.push(i);
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(random() * candidates.length)] ?? candidates[0];
}

/**
 * Compute absolute timestamps (ms) at which hints should reveal during a drawing phase.
 * For 2 hints on 80s: reveals at 50% remaining (40s elapsed) and 25% remaining (60s elapsed).
 */
export function computeHintSchedule(
  drawStartedAt: number,
  drawDurationMs: number,
  hintCount: number,
): number[] {
  if (hintCount <= 0) return [];
  if (hintCount === 1) return [drawStartedAt + Math.round(drawDurationMs * 0.55)];
  if (hintCount === 2) {
    return [
      drawStartedAt + Math.round(drawDurationMs * 0.5),
      drawStartedAt + Math.round(drawDurationMs * 0.75),
    ];
  }
  // 3+ hints: evenly spaced between 40% and 82% elapsed
  const times: number[] = [];
  for (let i = 0; i < hintCount; i++) {
    const frac = 0.4 + (0.42 * i) / (hintCount - 1);
    times.push(drawStartedAt + Math.round(drawDurationMs * frac));
  }
  return times;
}
