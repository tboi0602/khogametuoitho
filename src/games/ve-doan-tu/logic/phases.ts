import type { Player, PlayerId } from "@/core/game/contracts";
import { computeHintSchedule, maxRevealable } from "./hints";
import { drawerScore } from "./scoring";
import type { LogEntryInternal, State } from "./types";
import { drawChoices, entryId } from "./words/pool";

const MAX_LOG_ITEMS = 200;
export const REVEAL_MS = 6000;
export const GUESS_CUT_MS = 10_000;
export const LAST_GUESSER_MS = 30_000;

export function pushLog(
  state: State,
  entry: Omit<LogEntryInternal, "id">,
): void {
  state.log.push({ ...entry, id: state.nextLogId++ });
  if (state.log.length > MAX_LOG_ITEMS) {
    const excess = state.log.length - MAX_LOG_ITEMS;
    state.log.splice(0, excess);
    for (const id of Object.keys(state.acked)) {
      state.acked[id].log = Math.max(0, state.acked[id].log - excess);
    }
  }
}

export function getConnectedSet(state: State): Set<PlayerId> {
  if (!state.connected) {
    return new Set(state.players.map((p) => p.id));
  }
  const live = state.connected();
  return new Set(live.map((p) => p.id));
}

export function getPlayerName(state: State, id: PlayerId): string {
  return state.players.find((p) => p.id === id)?.name ?? "Người chơi";
}

export function ensurePlayerTracked(state: State, player: Player): void {
  if (!state.players.some((p) => p.id === player.id)) {
    state.players.push(player);
  }
  if (state.scores[player.id] === undefined) state.scores[player.id] = 0;
  if (state.correctCounts[player.id] === undefined) state.correctCounts[player.id] = 0;
  if (state.turnDeltas[player.id] === undefined) state.turnDeltas[player.id] = 0;
  if (!state.acked[player.id]) {
    state.acked[player.id] = { turn: -1, ops: 0, log: 0, scoresRev: -1 };
  }
}

export function startTurn(state: State, nowMs: number): void {
  let connected = getConnectedSet(state);

  // Skip disconnected players in current round
  while (
    state.turnIndexInRound < state.turnOrder.length &&
    !connected.has(state.turnOrder[state.turnIndexInRound])
  ) {
    state.turnIndexInRound++;
  }

  if (state.turnIndexInRound >= state.turnOrder.length) {
    state.round++;
    if (state.round > state.rules.rounds) {
      state.phase = "final";
      state.phaseStartedAt = nowMs;
      state.phaseEndsAt = null;
      state.choices = [];
      state.secretWord = null;
      state.scoresRev++;
      return;
    }
    // Commit the lobby queue before computing the new round's drawers,
    // eligible guessers and per-player delivery cursors.
    if (state.roundPlayers) {
      const roster = state.roundPlayers();
      for (const player of roster) ensurePlayerTracked(state, player);
      connected = new Set(roster.map(player => player.id));
    }
    // Everyone keeps a place in the order, so whoever is back in time still draws.
    const roster = state.roundPlayers ? connected : new Set(state.players.map((p) => p.id));
    state.turnOrder = [...state.players]
      .filter((p) => roster.has(p.id))
      .sort((a, b) => a.seat - b.seat)
      .map((p) => p.id);
    const first = state.turnOrder.findIndex((id) => connected.has(id));
    state.turnIndexInRound = Math.max(0, first);
  }

  if (state.turnOrder.length < 2) {
    state.phase = "final";
    state.phaseStartedAt = nowMs;
    state.phaseEndsAt = null;
    state.abortedReason = "Không đủ người chơi để tiếp tục.";
    state.scoresRev++;
    return;
  }

  state.turn++;
  state.drawerId = state.turnOrder[state.turnIndexInRound];
  state.ops = [];
  state.solvedOrder = [];
  state.revealedIndices = new Set();
  state.hintSchedule = [];
  state.nextHintIdx = 0;
  state.secretWord = null;
  state.eligibleGuessers = new Set(
    state.players
      .filter((p) => p.id !== state.drawerId && connected.has(p.id))
      .map((p) => p.id),
  );
  for (const p of state.players) {
    state.turnDeltas[p.id] = 0;
  }
  // Each turn starts with a clean chat; ink and chat cursors start over.
  state.log = [];
  for (const id of Object.keys(state.acked)) {
    state.acked[id].ops = 0;
    state.acked[id].log = 0;
    state.acked[id].turn = state.turn;
  }

  const desiredCount = state.rules.choices === "1" ? 1 : 3;
  let picked = drawChoices(state.pool, desiredCount, state.random, state.usedInMatch);
  if (picked.length === 0 && state.pool.length > 0) {
    // Safety net: reset in-match exclusions so a match can never run out of words
    state.usedInMatch.clear();
    picked = drawChoices(state.pool, desiredCount, state.random);
  }
  if (picked.length === 0) {
    picked = [{ t: "con mèo", c: "thu-cung", l: 1 }];
  }

  state.choices = picked;
  state.scoresRev++;

  const drawerName = getPlayerName(state, state.drawerId);
  if (picked.length === 1) {
    confirmWord(state, 0, nowMs);
  } else {
    state.phase = "picking";
    state.phaseStartedAt = nowMs;
    state.phaseEndsAt = nowMs + state.rules.pickSeconds * 1000;
    pushLog(state, { kind: "system", text: `${drawerName} đang chọn từ…` });
  }
}

export function confirmWord(state: State, index: number, nowMs: number): boolean {
  if (index < 0 || index >= state.choices.length) return false;
  const chosen = state.choices[index];
  state.secretWord = chosen;
  state.choices = [];
  state.usedInMatch.add(entryId(chosen));
  state.onWordUsed?.(chosen);

  state.phase = "drawing";
  state.drawDurationMs = state.rules.drawSeconds * 1000;
  const count = maxRevealable(chosen.t, state.rules.hints);
  state.phaseStartedAt = nowMs;
  state.phaseEndsAt = nowMs + state.drawDurationMs;
  state.revealedIndices = new Set();
  state.hintSchedule = computeHintSchedule(nowMs, state.drawDurationMs, count);
  state.nextHintIdx = 0;
  state.scoresRev++;

  const drawerName = getPlayerName(state, state.drawerId);
  pushLog(state, { kind: "system", text: `Lượt vẽ của ${drawerName}!` });
  return true;
}

export function endTurn(
  state: State,
  nowMs: number,
  reason: "timeout" | "all-guessed" | "drawer-left",
): void {
  if (state.phase === "reveal" || state.phase === "final") return;

  if (reason !== "drawer-left") {
    const guesserScores = state.solvedOrder.map((id) => state.turnDeltas[id] ?? 0);
    const dScore = drawerScore(guesserScores, state.eligibleGuessers.size);
    if (dScore > 0) {
      state.turnDeltas[state.drawerId] = dScore;
      state.scores[state.drawerId] = (state.scores[state.drawerId] ?? 0) + dScore;
    }
  } else {
    // Drawer left mid-turn: revoke turn points for fairness
    for (const id of state.solvedOrder) {
      const prev = state.turnDeltas[id] ?? 0;
      state.scores[id] = Math.max(0, (state.scores[id] ?? 0) - prev);
      state.correctCounts[id] = Math.max(0, (state.correctCounts[id] ?? 0) - 1);
      state.turnDeltas[id] = 0;
    }
    state.solvedOrder = [];
  }

  state.phase = "reveal";
  state.phaseStartedAt = nowMs;
  state.phaseEndsAt = nowMs + REVEAL_MS;
  state.choices = [];
  state.scoresRev++;

  const wordText = state.secretWord?.t ?? "";
  const msg =
    reason === "all-guessed"
      ? `Mọi người đều đã đoán đúng! Từ là "${wordText}".`
      : reason === "drawer-left"
        ? `Người vẽ đã rời phòng. Lượt này không tính điểm.`
        : `Hết giờ! Từ bí mật là "${wordText}".`;
  pushLog(state, { kind: "system", text: msg });
}

/** Once someone has solved and a single guesser is left, at most 30s remain. */
export function capForLastGuesser(state: State, nowMs: number): void {
  if (state.phaseEndsAt === null || state.solvedOrder.length === 0) return;
  const waiting = [...state.eligibleGuessers].filter((id) => !state.solvedOrder.includes(id));
  if (waiting.length === 1) state.phaseEndsAt = Math.min(state.phaseEndsAt, nowMs + LAST_GUESSER_MS);
}

/** Every correct guess takes 10s off the drawing clock. */
export function shortenAfterGuess(state: State, nowMs: number): void {
  if (state.phaseEndsAt === null) return;
  state.phaseEndsAt = Math.max(nowMs, state.phaseEndsAt - GUESS_CUT_MS);
  capForLastGuesser(state, nowMs);
}

export function advanceAfterReveal(state: State, nowMs: number): void {
  state.turnIndexInRound++;
  startTurn(state, nowMs);
}

/** Reconcile connected players on tick/deadline. Returns true if state changed. */
export function checkDisconnects(state: State, nowMs: number): boolean {
  if (!state.connected || state.phase === "final") return false;
  const connected = getConnectedSet(state);
  // The match never stops for absences. With the whole room gone, leave it be.
  if (!connected.size) return false;

  if (
    (state.phase === "picking" || state.phase === "drawing") &&
    !connected.has(state.drawerId)
  ) {
    endTurn(state, nowMs, "drawer-left");
    return true;
  }

  if (state.phase === "drawing") {
    let changed = false;
    // A guesser who comes back takes up the seat again for this same turn.
    for (const { id } of state.players) {
      if (id !== state.drawerId && connected.has(id) && !state.eligibleGuessers.has(id)) {
        state.eligibleGuessers.add(id);
        changed = true;
      }
    }
    for (const id of [...state.eligibleGuessers]) {
      if (!connected.has(id) && !state.solvedOrder.includes(id)) {
        state.eligibleGuessers.delete(id);
        changed = true;
      }
    }
    if (
      changed &&
      state.eligibleGuessers.size > 0 &&
      state.solvedOrder.length >= state.eligibleGuessers.size
    ) {
      endTurn(state, nowMs, "all-guessed");
      return true;
    }
    if (changed) {
      capForLastGuesser(state, nowMs);
      state.scoresRev++;
      return true;
    }
  }
  return false;
}
