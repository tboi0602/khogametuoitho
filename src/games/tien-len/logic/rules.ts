import type { GameRules, Player } from "@/core/game/contracts";
import { isCard } from "./cards";
import { applyMove, expire, startMatch, type Match, type Result } from "./match";
import type { PlayerView, TurnAction } from "./protocol";
import type { Settings } from "./settings";

type Config = { settings: Settings; previous?: Pick<Result,"number"|"winner">; connected?: () => readonly Player[]; now: () => number };
type State = { matchId: string; match: Match; config: Config; errors: Map<string, string> };

function connectedPlayers(state: State) {
  return new Set((state.config.connected?.() ?? state.match.players).map(({ id }) => id));
}

export const tienLenRules: GameRules<State, TurnAction, PlayerView, Config> = {
  mode: "turn-based",
  create({ matchId, players, settings: config, random }) {
    const previous = config.previous;
    const randomInt = (limit: number) => {
      const bound = Math.floor(2 ** 32 / limit) * limit;
      let word: number;
      do word = Math.floor(random() * 2 ** 32); while (word >= bound);
      return word % limit;
    };
    const seats = [...players].sort((a, b) => a.seat - b.seat).map(({ id, name }) => ({ id, name }));
    const match = startMatch(seats, (previous?.number ?? 0) + 1, previous?.winner, config.settings, config.now(), randomInt);
    return { matchId, match, config, errors: new Map() };
  },
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const { type, cards, revision, number } = raw as Record<string, unknown>;
    if (typeof revision !== "number" || !Number.isSafeInteger(revision) ||
        typeof number !== "number" || !Number.isSafeInteger(number)) return null;
    if (type === "pass") return { type, revision, number };
    if (type === "play" && Array.isArray(cards) && cards.length <= 13 && cards.every(isCard)) {
      return { type, cards, revision, number };
    }
    return null;
  },
  apply(state, id, action, now) {
    const { match, config, errors } = state;
    if (match.result) return false;
    if (expire(match, config.settings, now, connectedPlayers(state).has(match.players[match.turn].id))) errors.clear();
    if (action.number !== match.number || action.revision !== match.revision) {
      errors.set(id, "Bàn bài đã đổi. Hãy thử lại.");
      return true;
    }
    const message = applyMove(match, match.players.findIndex((seat) => seat.id === id), action, config.settings, now);
    if (message) errors.set(id, message);
    else errors.clear();
    return true;
  },
  getNextDeadline: ({ match }) => match.result ? null : match.deadline,
  onDeadline(state, now) {
    const { match, config } = state;
    expire(match, config.settings, now, connectedPlayers(state).has(match.players[match.turn].id));
    state.errors.clear();
  },
  getPlayerView(state, you) {
    const { match, config } = state;
    const index = match.players.findIndex(({ id }) => id === you);
    const connected = connectedPlayers(state);
    return {
      you, settings: config.settings, error: state.errors.get(you) ?? "",
      match: {
        number: match.number, revision: match.revision, turn: match.players[match.turn].id,
        required: index === match.turn ? match.required : null,
        remainingMs: Math.max(0, match.deadline - config.now()),
        players: match.players.map((player, seat) => ({
          ...player, count: match.hands[seat].length, passed: match.passed.includes(seat),
          place: match.result ? match.result.rows[seat].place : match.places.includes(seat) ? match.places.indexOf(seat) + 1 : match.forfeits?.includes(seat) ? match.players.length - match.forfeits.length + match.forfeits.indexOf(seat) + 1 : null,
          chop: match.chops[seat], connected: connected.has(player.id),
        })),
        hand: match.hands[index] ?? [],
        table: match.table ? { player: match.players[match.table.seat].id, combo: match.table.combo } : null,
        result: match.result,
      },
    };
  },
  getResult({ matchId, match }) {
    if (!match.result) return null;
    return {
      matchId, outcome: "completed",
      standings: match.result.rows.map(({ id, place, delta }) => ({
        playerId: id, rank: place, score: delta, status: "finished",
      })),
    };
  },
};
