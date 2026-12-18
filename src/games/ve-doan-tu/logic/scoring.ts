import type { Player } from "@/core/game/contracts";

const ORDER_BONUS = [50, 30, 15] as const;

/**
 * Points for a guesser who answers correctly with `timeLeftMs` remaining out of `totalMs`,
 * where `rank0` is 0 for the first correct guesser, 1 for the second, etc.
 * Range: 100..450.
 */
export function guesserScore(
  timeLeftMs: number,
  totalMs: number,
  rank0: number,
): number {
  const ratio = totalMs > 0 ? Math.min(1, Math.max(0, timeLeftMs / totalMs)) : 0;
  return 100 + Math.round(300 * ratio) + (ORDER_BONUS[rank0] ?? 0);
}

/**
 * Points for the drawer based on all guesser scores earned this turn and the number
 * of eligible guessers (active non-drawer players at turn start).
 * Awards 0 if nobody guessed; adds +50 sweep bonus when every eligible player guessed.
 */
export function drawerScore(
  guesserScores: readonly number[],
  eligibleGuessers: number,
): number {
  if (guesserScores.length === 0 || eligibleGuessers <= 0) return 0;
  const sum = guesserScores.reduce((acc, s) => acc + s, 0);
  const avg = sum / eligibleGuessers;
  const sweepBonus = guesserScores.length >= eligibleGuessers ? 50 : 0;
  return Math.round(avg) + sweepBonus;
}

export type ScoreEntry = {
  player: Player;
  score: number;
  correctCount: number;
};

/** Sort standings: highest score -> most correct guesses -> lowest seat. */
export function rankPlayers(entries: readonly ScoreEntry[]): ScoreEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.player.seat - b.player.seat;
  });
}
