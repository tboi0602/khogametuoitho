import type { GameResult, GameRules, PlayerId } from "@/core/game/contracts";
import type { CaroAction, CaroOptions, CaroState, CaroView } from "./types";
import { cellKey, parseCellKey } from "./types";

const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

function isWinningLine(state: CaroState, x: number, y: number, dx: number, dy: number, mark: "x" | "o") {
  let count = 1;
  let openEnd = false;
  for (const sign of [-1, 1]) {
    let step = 1;
    while (state.board[cellKey(x + dx * step * sign, y + dy * step * sign)] === mark) { count++; step++; }
    if (!state.board[cellKey(x + dx * step * sign, y + dy * step * sign)]) openEnd = true;
  }
  return count >= state.winLength && openEnd;
}

function lineCells(state: CaroState, x: number, y: number, dx: number, dy: number, mark: "x" | "o") {
  const cells = [{ x, y }];
  for (const sign of [-1, 1]) {
    let step = 1;
    while (state.board[cellKey(x + dx * step * sign, y + dy * step * sign)] === mark) {
      cells.push({ x: x + dx * step * sign, y: y + dy * step * sign });
      step++;
    }
  }
  return cells;
}

export function starterIndex(round: number) {
  return (round - 1) % 2;
}

function finishRound(state: CaroState, winnerId: string, surrenderedBy: string | null = null) {
  state.phase = "finished";
  state.winnerId = winnerId;
  state.surrenderedBy = surrenderedBy;
  state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 1;
}

export const caroRules: GameRules<CaroState, CaroAction, CaroView, CaroOptions> = {
  mode: "turn-based",
  create({ matchId, players, settings }) {
    const selected = players.slice(0, 2);
    const scores: Record<string, number> = {};
    selected.forEach((player) => { scores[player.id] = 0; });
    return { matchId, players: selected, board: {}, currentPlayerId: selected[0]?.id ?? "", scores, phase: "playing", winnerId: null, surrenderedBy: null, winningLine: [], lastMove: null, moveCount: 0, round: 1, winLength: Math.max(3, Math.min(10, Math.floor(settings.winLength || 5))) };
  },
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const value = raw as Record<string, unknown>;
    if (value.type === "rematch") return { type: "rematch" };
    if (value.type === "surrender") {
      const round = value.round;
      return typeof round === "number" && Number.isSafeInteger(round) && round > 0
        ? { type: "surrender", round } : null;
    }
    if (value.type !== "place" || !Number.isSafeInteger(value.x) || !Number.isSafeInteger(value.y)) return null;
    if (Math.abs(value.x as number) > 1_000_000 || Math.abs(value.y as number) > 1_000_000) return null;
    return { type: "place", x: value.x as number, y: value.y as number };
  },
  apply(state, playerId: PlayerId, action: CaroAction) {
    if (!state.players.some((player) => player.id === playerId)) return false;
    if (action.type === "rematch") {
      if (state.phase !== "finished") return false;
      state.board = {};
      state.phase = "playing";
      state.winnerId = null;
      state.surrenderedBy = null;
      state.winningLine = [];
      state.lastMove = null;
      state.moveCount = 0;
      state.round += 1;
      state.currentPlayerId = state.players[starterIndex(state.round)]?.id ?? playerId;
      return true;
    }
    if (action.type === "surrender") {
      if (state.phase !== "playing" || action.round !== state.round) return false;
      const opponent = state.players.find(player => player.id !== playerId);
      if (!opponent) return false;
      finishRound(state, opponent.id, playerId);
      return true;
    }
    if (state.phase !== "playing" || playerId !== state.currentPlayerId) return false;
    const key = cellKey(action.x, action.y);
    if (state.board[key]) return false;
    const mark = state.players.findIndex((player) => player.id === playerId) === 0 ? "x" : "o";
    state.board[key] = mark;
    state.lastMove = key;
    state.moveCount += 1;
    const winningDirection = DIRECTIONS.find(([dx, dy]) => isWinningLine(state, action.x, action.y, dx, dy, mark));
    if (winningDirection) {
      finishRound(state, playerId);
      state.winningLine = lineCells(state, action.x, action.y, winningDirection[0], winningDirection[1], mark).slice(0, state.winLength).map(({ x, y }) => cellKey(x, y));
    } else {
      state.currentPlayerId = state.players.find((player) => player.id !== playerId)?.id ?? playerId;
    }
    return true;
  },
  getPlayerView(state): CaroView {
    const { board, ...view } = state;
    return { ...view, scores: { ...state.scores }, players: state.players.map(player => ({ ...player })), marks: { ...board } };
  },
  getResult(state): GameResult | null {
    if (state.phase !== "finished") return null;
    return { matchId: state.matchId, outcome: "completed", standings: state.players.map((player) => ({ playerId: player.id, rank: player.id === state.winnerId ? 1 : 2, score: state.scores[player.id] ?? 0, status: "finished" })) };
  },
};

export { parseCellKey };
