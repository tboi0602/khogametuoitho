import type { RoomState } from "./room";

/** Room snapshots must not replace the configuration owned by a live match. */
export function preserveMatchSettings(
  current: RoomState | null,
  incoming: RoomState,
  activeMatch: boolean,
): RoomState {
  const active = (room: RoomState) => room.phase === "playing" || room.phase === "finished";
  if (!activeMatch || !current || current.sessionId !== incoming.sessionId ||
      current.gameId !== incoming.gameId || !active(current) || !active(incoming)) return incoming;
  if (JSON.stringify(current.rulesConfig ?? null) !== JSON.stringify(incoming.rulesConfig ?? null)) return incoming;
  // Keep the same object reference through repeated final-screen updates too.
  // A fresh object here would restart the guest runtime mid-turn.
  return { ...incoming, rulesConfig: current.rulesConfig };
}
