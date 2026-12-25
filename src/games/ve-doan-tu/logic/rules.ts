import type { GameResult, GameRules, PlayerId } from "@/core/game/contracts";
import { MAX_OPS_PER_TURN, parseOp, type Op } from "./canvas-ops";
import { isCloseGuess, matchesWord } from "./guess";
import { buildMask, pickRevealIndex } from "./hints";
import { sliceDelta } from "./op-log";
import {
  advanceAfterReveal,
  checkDisconnects,
  confirmWord,
  endTurn,
  ensurePlayerTracked,
  getConnectedSet,
  getPlayerName,
  pushLog,
  shortenAfterGuess,
  startTurn,
} from "./phases";
import { guesserScore, rankPlayers } from "./scoring";
import type {
  Action,
  LogItem,
  PlayerRow,
  RuntimeSettings,
  State,
  View,
} from "./types";
import { entryId } from "./words/pool";

const MAX_OPS_PER_SECOND = 40;
const GUESS_COOLDOWN_MS = 600;
const MAX_GUESS_LEN = 60;

function visibleLogFor(state: State, viewerId: PlayerId): LogItem[] {
  const canSeeSolverChat =
    viewerId === state.drawerId ||
    state.solvedOrder.includes(viewerId) ||
    state.phase === "reveal" ||
    state.phase === "final";

  const out: LogItem[] = [];
  for (const entry of state.log) {
    if (entry.onlyFor && entry.onlyFor !== viewerId) continue;
    if (entry.kind === "solverChat" && !canSeeSolverChat) continue;
    out.push({
      id: entry.id,
      kind: entry.kind,
      ...(entry.senderId !== undefined && { senderId: entry.senderId }),
      ...(entry.senderName !== undefined && { senderName: entry.senderName }),
      text: entry.text,
      ...(entry.points !== undefined && { points: entry.points }),
    });
  }
  return out;
}

export const veDoanTuRules: GameRules<State, Action, View, RuntimeSettings> = {
  mode: "turn-based",

  create({ matchId, players, settings, random }) {
    const sorted = [...players].sort((a, b) => a.seat - b.seat);
    const nowMs = settings.now();
    const state: State = {
      matchId,
      players: [...sorted],
      rules: settings.rules,
      pool: [...settings.pool],
      usedInMatch: new Set(),
      random,
      now: settings.now,
      connected: settings.connected,
      roundPlayers: settings.roundPlayers,
      onWordUsed: settings.onWordUsed,

      phase: "picking",
      round: 1,
      turn: 0,
      turnIndexInRound: 0,
      turnOrder: sorted.map((p) => p.id),
      drawerId: sorted[0]?.id ?? "",

      phaseStartedAt: nowMs,
      phaseEndsAt: null,
      drawDurationMs: settings.rules.drawSeconds * 1000,

      choices: [],
      secretWord: null,
      revealedIndices: new Set(),
      hintSchedule: [],
      nextHintIdx: 0,

      scores: {},
      correctCounts: {},
      turnDeltas: {},
      solvedOrder: [],
      eligibleGuessers: new Set(),
      scoresRev: 0,

      ops: [],
      log: [],
      nextLogId: 1,

      acked: {},
      lastGuessAt: {},
      opWindowStart: nowMs,
      opWindowCount: 0,

      abortedReason: null,
    };

    for (const p of sorted) ensurePlayerTracked(state, p);
    // Start with a connected drawer without losing earlier seats in round one.
    const live = getConnectedSet(state);
    const first = state.turnOrder.findIndex(id => live.has(id));
    if (first > 0) state.turnOrder.push(...state.turnOrder.splice(0, first));
    startTurn(state, nowMs);
    return state;
  },

  parseAction(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const v = raw as Record<string, unknown>;

    if (v.type === "pick") {
      if (typeof v.index !== "number" || !Number.isInteger(v.index) || v.index < 0 || v.index > 2) {
        return null;
      }
      return { type: "pick", index: v.index };
    }

    if (v.type === "op") {
      if (!Array.isArray(v.ops) || v.ops.length === 0 || v.ops.length > 24) return null;
      const parsed: Op[] = [];
      for (const item of v.ops) {
        const op = parseOp(item);
        if (!op) return null;
        parsed.push(op);
      }
      return { type: "op", ops: parsed };
    }

    if (v.type === "guess") {
      if (typeof v.text !== "string") return null;
      const trimmed = v.text.trim().slice(0, MAX_GUESS_LEN);
      if (trimmed.length === 0) return null;
      return { type: "guess", text: trimmed };
    }

    if (v.type === "ack") {
      if (
        typeof v.turn !== "number" || !Number.isSafeInteger(v.turn) ||
        typeof v.ops !== "number" || !Number.isSafeInteger(v.ops) || v.ops < 0 ||
        typeof v.log !== "number" || !Number.isSafeInteger(v.log) || v.log < 0 ||
        typeof v.scoresRev !== "number" || !Number.isSafeInteger(v.scoresRev)
      ) {
        return null;
      }
      return { type: "ack", turn: v.turn, ops: v.ops, log: v.log, scoresRev: v.scoresRev };
    }

    if (v.type === "resync") {
      if (
        typeof v.turn !== "number" || !Number.isSafeInteger(v.turn) ||
        typeof v.ops !== "number" || !Number.isSafeInteger(v.ops) || v.ops < 0 ||
        typeof v.log !== "number" || !Number.isSafeInteger(v.log) || v.log < 0
      ) {
        return null;
      }
      return { type: "resync", turn: v.turn, ops: v.ops, log: v.log };
    }

    return null;
  },

  apply(state, playerId, action, nowMs) {
    if (!state.players.some((p) => p.id === playerId)) return false;

    if (action.type === "ack") {
      const cur = state.acked[playerId];
      if (!cur) return false;
      // A late ACK from the previous turn counts items that no longer exist.
      if (action.turn === state.turn) {
        cur.turn = action.turn;
        cur.ops = Math.max(cur.ops, Math.min(action.ops, state.ops.length));
        cur.log = Math.max(cur.log, action.log);
      }
      cur.scoresRev = Math.max(cur.scoresRev, action.scoresRev);
      // Never trigger a publish loop on ack
      return false;
    }

    if (action.type === "resync") {
      const cur = state.acked[playerId];
      if (!cur) return false;
      cur.turn = action.turn === state.turn ? state.turn : -1;
      cur.ops = Math.min(action.ops, state.ops.length);
      cur.log = action.turn === state.turn ? action.log : 0;
      cur.scoresRev = -1;
      return true;
    }

    if (action.type === "pick") {
      if (state.phase !== "picking" || playerId !== state.drawerId) return false;
      return confirmWord(state, action.index, nowMs);
    }

    if (action.type === "op") {
      if (state.phase !== "drawing" || playerId !== state.drawerId) return false;
      if (nowMs - state.opWindowStart >= 1000) {
        state.opWindowStart = nowMs;
        state.opWindowCount = 0;
      }
      if (state.opWindowCount >= MAX_OPS_PER_SECOND) return false;
      if (state.ops.length + action.ops.length > MAX_OPS_PER_TURN) return false;
      state.opWindowCount++;
      state.ops.push(...action.ops);
      return true;
    }

    if (action.type === "guess") {
      if (state.phase !== "drawing" || !state.secretWord) return false;
      const last = state.lastGuessAt[playerId] ?? -Infinity;
      if (nowMs - last < GUESS_COOLDOWN_MS) return false;
      state.lastGuessAt[playerId] = nowMs;

      // Drawer cannot chat during drawing (prevents accidental spoilers)
      if (playerId === state.drawerId) return false;

      const senderName = getPlayerName(state, playerId);

      // Already solved -> route to private solver chat
      if (state.solvedOrder.includes(playerId)) {
        pushLog(state, {
          kind: "solverChat",
          senderId: playerId,
          senderName,
          text: action.text,
        });
        return true;
      }

      // Check exact match (folded Vietnamese + aliases)
      if (matchesWord(action.text, state.secretWord.t, state.secretWord.a)) {
        const rank0 = state.solvedOrder.length;
        const timeLeftMs = Math.max(0, (state.phaseEndsAt ?? nowMs) - nowMs);
        const pts = state.eligibleGuessers.has(playerId)
          ? guesserScore(timeLeftMs, state.drawDurationMs, rank0)
          : 0;

        state.solvedOrder.push(playerId);
        state.turnDeltas[playerId] = pts;
        state.scores[playerId] = (state.scores[playerId] ?? 0) + pts;
        state.correctCounts[playerId] = (state.correctCounts[playerId] ?? 0) + 1;
        state.scoresRev++;

        // NEVER include the secret word text in public `ok` log
        pushLog(state, {
          kind: "ok",
          senderId: playerId,
          senderName,
          text: `${senderName} đã đoán đúng!`,
          points: pts,
        });

        // If every eligible guesser has solved, finish turn immediately
        if (
          state.eligibleGuessers.size > 0 &&
          [...state.eligibleGuessers].every((id) => state.solvedOrder.includes(id))
        ) {
          endTurn(state, nowMs, "all-guessed");
        } else {
          shortenAfterGuess(state, nowMs);
        }
        return true;
      }

      // Close guess: text and note stay with the guesser, since a near-miss gives the word away
      if (isCloseGuess(action.text, state.secretWord.t, state.secretWord.a)) {
        pushLog(state, {
          kind: "guess",
          senderId: playerId,
          senderName,
          text: action.text,
          onlyFor: playerId,
        });
        pushLog(state, {
          kind: "close",
          text: "Gần đúng rồi!",
          onlyFor: playerId,
        });
        return true;
      }

      pushLog(state, {
        kind: "guess",
        senderId: playerId,
        senderName,
        text: action.text,
      });
      return true;
    }

    return false;
  },

  getNextDeadline(state) {
    if (state.phase === "final") return null;
    const nextHint = state.hintSchedule[state.nextHintIdx];
    if (state.phase === "drawing" && nextHint !== undefined && state.phaseEndsAt !== null) {
      return Math.min(nextHint, state.phaseEndsAt);
    }
    return state.phaseEndsAt;
  },

  onDeadline(state, nowMs) {
    if (checkDisconnects(state, nowMs)) return;

    if (state.phase === "picking") {
      if (state.phaseEndsAt !== null && nowMs >= state.phaseEndsAt) {
        const autoIdx = Math.floor(state.random() * Math.max(1, state.choices.length));
        confirmWord(state, autoIdx, nowMs);
      }
      return;
    }

    if (state.phase === "drawing") {
      if (state.phaseEndsAt !== null && nowMs >= state.phaseEndsAt) {
        endTurn(state, nowMs, "timeout");
        return;
      }
      // Only the host picks letters. Catch up after a delayed timer without
      // sending future hints or the answer to guessers.
      while (state.secretWord && state.hintSchedule[state.nextHintIdx] <= nowMs) {
        const index = pickRevealIndex(state.secretWord.t, state.revealedIndices, state.random);
        state.nextHintIdx++;
        if (index !== null) state.revealedIndices.add(index);
      }
      return;
    }

    if (state.phase === "reveal") {
      if (state.phaseEndsAt !== null && nowMs >= state.phaseEndsAt) {
        advanceAfterReveal(state, nowMs);
      }
    }
  },

  getPlayerView(state, playerId) {
    const isDrawer = playerId === state.drawerId;
    const hasSolved = state.solvedOrder.includes(playerId);
    const canSeeWord =
      isDrawer || hasSolved || state.phase === "reveal" || state.phase === "final";

    const ack = state.acked[playerId] ?? { turn: -1, ops: 0, log: 0, scoresRev: -1 };
    const opsAcked = ack.turn === state.turn ? ack.ops : 0;
    const opsDelta = sliceDelta(state.ops, opsAcked);

    const visibleLog = visibleLogFor(state, playerId);
    const logDelta = sliceDelta(visibleLog, ack.log);

    const includePlayers = ack.scoresRev !== state.scoresRev;
    let playersView: PlayerRow[] | undefined;
    if (includePlayers) {
      const connected = getConnectedSet(state);
      playersView = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        seat: p.seat,
        score: state.scores[p.id] ?? 0,
        turnDelta: state.turnDeltas[p.id] ?? 0,
        guessed: state.solvedOrder.includes(p.id),
        connected: connected.has(p.id),
        correctCount: state.correctCounts[p.id] ?? 0,
      }));
    }

    const nowMs = state.now();
    const endsInMs =
      state.phaseEndsAt !== null ? Math.max(0, Math.round(state.phaseEndsAt - nowMs)) : null;

    const totalTurns = Math.max(1, state.turnOrder.length * state.rules.rounds);

    return {
      matchId: state.matchId,
      phase: state.phase,
      round: Math.min(state.round, state.rules.rounds),
      rounds: state.rules.rounds,
      turn: state.turn,
      turns: totalTurns,
      drawerId: state.drawerId,
      endsInMs,
      category: state.secretWord?.c ?? null,
      mask: state.secretWord ? buildMask(state.secretWord.t, state.revealedIndices) : "",
      word: canSeeWord ? (state.secretWord?.t ?? null) : null,
      choices:
        state.phase === "picking" && isDrawer
          ? state.choices.map((c) => ({ id: entryId(c), text: c.t, category: c.c }))
          : null,
      ...(playersView !== undefined && { players: playersView }),
      scoresRev: state.scoresRev,
      ops: opsDelta,
      log: logDelta,
      abortedReason: state.abortedReason,
    };
  },

  getResult(state): GameResult | null {
    if (state.phase !== "final") return null;
    const connected = getConnectedSet(state);
    const ranked = rankPlayers(
      state.players.map((player) => ({
        player,
        score: state.scores[player.id] ?? 0,
        correctCount: state.correctCounts[player.id] ?? 0,
      })),
    );
    const isDraw =
      !state.abortedReason &&
      ranked.length >= 2 &&
      ranked[0].score === ranked[1].score &&
      ranked[0].correctCount === ranked[1].correctCount;

    return {
      matchId: state.matchId,
      outcome: state.abortedReason ? "aborted" : isDraw ? "draw" : "completed",
      standings: ranked.map((entry, idx) => ({
        playerId: entry.player.id,
        rank: state.abortedReason ? null : idx + 1,
        score: entry.score,
        status: connected.has(entry.player.id) ? "finished" : "disconnected",
      })),
      ...(state.abortedReason && { reason: state.abortedReason }),
    };
  },
};
