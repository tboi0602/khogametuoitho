import { pickConnection, type Connection, type Connections } from "./connection-options";
import { matchTransport } from "./match-transport";

// The host picks the connection when it creates a room and everyone in that room
// follows it, so changing /setting never splits a room in two.
let active: { gameId: string; connection?: unknown } | null = null;

export function setRoomConnection(room: { gameId: string; connection?: unknown } | null) {
  active = room;
}

export function roomConnection(game: string): Connection {
  return pickConnection(game, active?.gameId === game ? active.connection : undefined);
}

export function usesFightServer() {
  return matchTransport === "preview-fight" ||
    (matchTransport === "mixed" && roomConnection("bleach-vs-naruto") === "cloud");
}

/** The choices saved from /setting. Defaults apply when they cannot be read. */
export async function readConnections(): Promise<Connections> {
  // P2P and preview builds are fixed, and `next dev` has no Worker to ask.
  if (matchTransport !== "mixed") return {};
  try {
    const response = await fetch("/api/connections", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    const data: unknown = response.ok ? await response.json() : null;
    return data && typeof data === "object" ? data as Connections : {};
  } catch {
    return {};
  }
}
