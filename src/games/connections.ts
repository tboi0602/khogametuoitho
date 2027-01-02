// The one place that says how each game connects online. A new game adds one line
// here (the type check fails without it); no other connection list needs editing.
// The Worker reads this file too, so keep it free of browser and build variables.
// The room screen also gives every game its notices (reconnecting, host busy in P2P).
import type { GameId } from "./catalog";

export type GameConnection = {
  /**
   * The Worker room that can run matches, or `null` for P2P only.
   * "match": `cloudflare/group-match.ts` runs the rules. "pair": `pair-match.ts`, which takes a plain roster.
   * "fight": only relays Naruto's inputs. `seats` is at most 10; a bigger match runs P2P.
   */
  cloud: { room: "match" | "pair" | "fight"; seats: number } | null;
  /** Cloud is used until /setting saves another choice. */
  cloudByDefault?: boolean;
  /** A slow link gets longer before its seat counts as lost, and the server ticks slower. */
  turnBased?: boolean;
  /** A rematch can keep the same server sockets. */
  sameSocketRematch?: boolean;
  /** `false` for a lockstep game, which cannot replay missed frames after a dropped link. */
  resumes?: boolean;
};

export const GAME_CONNECTIONS: Record<GameId, GameConnection> = {
  "fart-together": { cloud: null },
  "lat-dat": { cloud: null },
  // Files go through `cloudflare/dub-storage.ts`; the room itself is P2P with the host.
  "long-tieng": { cloud: null, turnBased: true, sameSocketRematch: true },
  "ve-doan-tu": { cloud: { room: "match", seats: 10 }, cloudByDefault: true, turnBased: true, sameSocketRematch: true },
  "tron-trong-tranh": { cloud: { room: "match", seats: 6 }, sameSocketRematch: true },
  "mist-herd": { cloud: { room: "match", seats: 10 }, sameSocketRematch: true },
  "tank-maze": { cloud: { room: "match", seats: 10 } },
  caro: { cloud: { room: "pair", seats: 2 }, cloudByDefault: true, turnBased: true },
  "tien-len": { cloud: { room: "match", seats: 4 }, cloudByDefault: true, turnBased: true, sameSocketRematch: true },
  "bleach-vs-naruto": { cloud: { room: "fight", seats: 2 }, resumes: false },
};

/** `undefined` for a name that is not a game, so untrusted ids are safe to pass. */
export function connectionOf(game: string): GameConnection | undefined {
  return Object.hasOwn(GAME_CONNECTIONS, game) ? GAME_CONNECTIONS[game as GameId] : undefined;
}

export const isTurnGame = (game: string) => !!connectionOf(game)?.turnBased;
/** Games whose server session can replace match state without replacing sockets. */
export const hasPersistentMatches = (game: string) => !!connectionOf(game)?.sameSocketRematch;
export const resumesAfterDrop = (game: string) => connectionOf(game)?.resumes !== false;
