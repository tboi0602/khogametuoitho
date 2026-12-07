import type { Player } from "@/core/game/contracts";
import type { TankMazeState } from "./types";

// Joining only changes the next spawn roster; current scores and round stay intact.
export function setRoundPlayers(state: TankMazeState, players: Player[]) {
  if (state.phase !== "round-end" || players.length < 2 || players.length > 10) return false;
  if (new Set(players.map((player) => player.id)).size !== players.length || new Set(players.map((player) => player.seat)).size !== players.length) return false;
  state.players = [...players];
  for (const player of players) state.scores[player.id] ??= 0;
  return true;
}
