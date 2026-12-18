import type { RoomState } from "./room";

/** Room snapshots must not replace the configuration owned by a live match. */
export function preserveMatchSettings(
  current: RoomState | null,
  incoming: RoomState,
  activeServerMatch: boolean,
): RoomState {
  const active = (room: RoomState) => room.phase === "playing" || room.phase === "finished";
  if (!activeServerMatch || !current || current.sessionId !== incoming.sessionId ||
      current.gameId !== incoming.gameId || !active(current) || !active(incoming)) return incoming;
  // Keep the same object reference through repeated final-screen updates too.
  // Otherwise a game effect can reopen the old match with a different seat key.
  return { ...incoming, rulesConfig: current.rulesConfig };
}
