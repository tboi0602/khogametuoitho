import type { Player } from "@/core/game/contracts";
type Round = { match: string; hunter: string; pair: string };
// The same host transport survives rematches. React remounts must not advance the rotation.
const history = new WeakMap<object, Round>();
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
