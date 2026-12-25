import type { PlayerId } from "@/core/game/contracts";
import { createInkLog } from "./ink-log";
import { isMissingInk } from "./delivery";
import type { ChainEntry, RelayState } from "./types";

export const WRITE_MS = 45_000;
export const GUESS_MS = 45_000;
/** Clients hand in unfinished work at zero; this leaves time for it to arrive. */
export const SUBMIT_GRACE_MS = 2_500;
/** A short network drop must not cost someone their turn. */
export const AWAY_MS = 8_000;
const RECAP_TEXT_MS = 3_000;
const RECAP_DRAWING_MS = 5_000;
/** Stitch: a part joins the picture; the finished picture stays longer. */
const RECAP_PART_MS = 2_500;
const RECAP_WHOLE_MS = 7_000;

export function stepDuration(state: RelayState): number {
  const phase = state.plan.phaseAt(state.step);
  return phase === "draw" ? state.rules.drawSeconds * 1000 : phase === "write" ? WRITE_MS : GUESS_MS;
}

export function isConnected(state: RelayState, id: PlayerId): boolean {
  return !state.connected || state.connected().some((p) => p.id === id);
}

/** Players still taking part: connected, or away only briefly. */
function presentPlayers(state: RelayState, nowMs: number) {
  if (!state.connected) return state.players;
  const live = new Set(state.connected().map((p) => p.id));
  return state.players.filter(({ id }) => {
    if (live.has(id)) {
      delete state.awaySince[id];
      return true;
    }
    state.awaySince[id] ??= nowMs;
    return nowMs - state.awaySince[id] < AWAY_MS;
  });
}

export function startStep(state: RelayState, step: number, nowMs: number): void {
  state.step = step;
  state.phase = state.plan.phaseAt(step);
  state.texts = {};
  state.inks = Object.fromEntries(state.players.map((p) => [p.id, createInkLog()]));
  state.submitted = new Set();
  state.phaseEndsAt = nowMs + stepDuration(state) + SUBMIT_GRACE_MS;
  state.rev++;
}

/** The word on top of a notebook. A skipped guess falls back to the previous word. */
export function promptFor(state: RelayState, chain: number): string {
  const { entries } = state.chains[chain];
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.kind === "text" && !entry.skipped) return entry.text;
  }
  return "";
}

function closeStep(state: RelayState, nowMs: number): void {
  state.players.forEach((player, seat) => {
    let entry: ChainEntry;
    if (state.phase === "draw") {
      entry = { kind: "drawing", playerId: player.id, ink: state.inks[player.id] };
    } else {
      const text = state.texts[player.id];
      entry = state.phase === "write"
        ? { kind: "text", playerId: player.id, text: text ?? state.suggestions[player.id][0], skipped: false }
        : { kind: "text", playerId: player.id, text: text ?? "", skipped: text === undefined };
    }
    state.chains[state.plan.notebookAt(seat, state.step)].entries.push(entry);
  });
  if (state.step + 1 < state.plan.steps) startStep(state, state.step + 1, nowMs);
  else showRecap(state, 0, 1, nowMs);
}

function recapDuration(state: RelayState, chain: number, shown: number): number {
  const { entries } = state.chains[chain];
  if (entries[shown - 1]?.kind !== "drawing") return RECAP_TEXT_MS;
  if (state.rules.mode !== "stitch") return RECAP_DRAWING_MS;
  return shown < entries.length ? RECAP_PART_MS : RECAP_WHOLE_MS;
}

function showRecap(state: RelayState, chain: number, shown: number, nowMs: number): void {
  state.phase = "recap";
  state.recap = { chain, shown };
  state.phaseEndsAt = nowMs + recapDuration(state, chain, shown);
  state.rev++;
}

export function advanceRecap(state: RelayState, nowMs: number): void {
  const { chain, shown } = state.recap;
  if (shown < state.chains[chain].entries.length) showRecap(state, chain, shown + 1, nowMs);
  else if (chain + 1 < state.chains.length) showRecap(state, chain + 1, 1, nowMs);
  else finishMatch(state);
}

export function finishMatch(state: RelayState, abortedReason: string | null = null): void {
  state.phase = "final";
  state.phaseEndsAt = null;
  state.abortedReason = abortedReason;
  state.rev++;
}

/** Move on once everyone still here has handed in their work. */
export function advanceIfReady(state: RelayState, nowMs: number): boolean {
  if (state.phase === "recap" || state.phase === "final") return false;
  if (!presentPlayers(state, nowMs).every((p) => state.submitted.has(p.id))) return false;
  closeStep(state, nowMs);
  return true;
}

/** Clock tick: departures and deadlines. */
export function tick(state: RelayState, nowMs: number): void {
  if (state.phase === "final") return;
  if (state.players.length < state.plan.minPlayers) {
    finishMatch(state, `Chế độ này cần ít nhất ${state.plan.minPlayers} người.`);
    return;
  }
  const expired = state.phaseEndsAt !== null && nowMs >= state.phaseEndsAt;
  if (state.phase === "recap") {
    if (expired) advanceRecap(state, nowMs);
    return;
  }
  // Absences never end the match; with the whole room gone, leave it be.
  if (!presentPlayers(state, nowMs).length) return;
  if (!advanceIfReady(state, nowMs) && expired) closeStep(state, nowMs);
}

/** True while a connected player is still downloading drawings. */
export function hasPendingInk(state: RelayState): boolean {
  return state.players.some((p) => isConnected(state, p.id) && isMissingInk(state, p.id));
}
