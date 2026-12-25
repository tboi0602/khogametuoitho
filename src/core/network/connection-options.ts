// Which online connection a game can really run on, as set in `games/connections.ts`.
// Shared by the client and the Worker, so no build variables here.
import { connectionOf } from "../../games/connections";

/** "p2p": the room host's computer runs the match. "cloud": it goes through the Cloudflare Worker. */
export type Connection = "p2p" | "cloud";
export type Connections = Record<string, Connection>;

export function connectionChoices(game: string): Connection[] {
  return connectionOf(game)?.cloud ? ["p2p", "cloud"] : ["p2p"];
}

export const defaultConnection = (game: string): Connection =>
  connectionOf(game)?.cloudByDefault ? "cloud" : "p2p";

/** Most players the Worker's match room takes for this game; 0 when it has none. */
export function matchRoomSeats(game: string) {
  const cloud = connectionOf(game)?.cloud;
  return cloud && cloud.room !== "fight" ? cloud.seats : 0;
}

/** A saved or received value counts only when the game really has that connection. */
export function pickConnection(game: string, value: unknown): Connection {
  return connectionChoices(game).find(choice => choice === value) ?? defaultConnection(game);
}
