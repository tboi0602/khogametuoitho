import type { Player } from "@/core/game/contracts";
import {
  exportSeries,
  type MatchSummary,
  type SeriesCarry,
} from "../logic/scoring";
type Round = { match: string; hunter: string; pair: string };
type RoomScore = { match: string; carry: SeriesCarry };
// The same host transport survives rematches. React remounts must not advance the rotation.
const history = new WeakMap<object, Round>();
const series = new WeakMap<object, RoomScore>();
export function hunterForRound(
  room: object,
  match: string,
  players: readonly Player[],
  random: () => number,
) {
  const last = history.get(room);
  if (last?.match === match) return last.hunter;
  const pair =
    players.length === 2 ? JSON.stringify(players.map((p) => p.id).sort()) : "";
  const hunter =
    pair && last?.pair === pair
      ? players.find((p) => p.id !== last.hunter)!.id
      : players[Math.floor(random() * players.length)].id;
  history.set(room, { match, hunter, pair });
  return hunter;
}
export function seriesForRoom(room: object | null | undefined): SeriesCarry | undefined {
  return room ? series.get(room)?.carry : undefined;
}
export function recordRoomSeries(
  room: object | null | undefined,
  match: string,
  summary: MatchSummary,
  lastHunterId?: string,
) {
  if (!room) return;
  const current = series.get(room);
  if (current?.match === match) return;
  series.set(room, {
    match,
    carry: exportSeries(summary, current?.carry ?? null, lastHunterId),
  });
}
export function resetRoomSeries(room: object | null | undefined) {
  if (room) series.delete(room);
}
