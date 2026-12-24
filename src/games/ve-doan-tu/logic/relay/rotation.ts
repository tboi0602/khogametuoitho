import type { RelayPhase } from "./types";

/** Three people are needed for a word to be written, drawn and guessed by others. */
export const RELAY_MIN_PLAYERS = 3;

/** Notebook held by `player` at `step`. Steps 1..count-1 never return their own. */
export function chainFor(player: number, step: number, count: number): number {
  return (((player - step) % count) + count) % count;
}

export function phaseForStep(step: number): Extract<RelayPhase, "write" | "draw" | "guess"> {
  if (step === 0) return "write";
  return step % 2 === 1 ? "draw" : "guess";
}
