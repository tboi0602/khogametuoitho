import type { GameMode, RulesConfig } from "../types";
import type { RelayPhase } from "./types";

/** Three people are needed for a word to be written, drawn and guessed by others. */
export const RELAY_MIN_PLAYERS = 3;
export const STITCH_MIN_PLAYERS = 2;

export type WorkPhase = Extract<RelayPhase, "write" | "draw" | "guess">;

/** Who works on which notebook, and on what, at every step of a match. */
export type RelayPlan = {
  minPlayers: number;
  steps: number;
  phaseAt: (step: number) => WorkPhase;
  /** Index of the notebook held by the player at `seat`. */
  notebookAt: (seat: number, step: number) => number;
};

/** Notebook held by `player` at `step`. Steps 1..count-1 never return their own. */
export function chainFor(player: number, step: number, count: number): number {
  return (((player - step) % count) + count) % count;
}

export function planFor(rules: Pick<RulesConfig, "mode" | "parts">, count: number): RelayPlan {
  if (rules.mode === "stitch") {
    return {
      minPlayers: STITCH_MIN_PLAYERS,
      // Nobody draws on the same picture twice, so a small table makes shorter pictures.
      steps: 1 + Math.min(rules.parts, count),
      phaseAt: (step) => step === 0 ? "write" : "draw",
      // The author of a word also draws its first part, then passes it on.
      notebookAt: (seat, step) => chainFor(seat, Math.max(0, step - 1), count),
    };
  }
  return {
    minPlayers: RELAY_MIN_PLAYERS,
    steps: count,
    phaseAt: (step) => step === 0 ? "write" : step % 2 === 1 ? "draw" : "guess",
    notebookAt: (seat, step) => chainFor(seat, step, count),
  };
}

export const minPlayersFor = (mode: GameMode) =>
  mode === "relay" ? RELAY_MIN_PLAYERS : mode === "stitch" ? STITCH_MIN_PLAYERS : 1;
