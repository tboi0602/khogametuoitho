import type { Player } from "@/core/game/contracts";

export type CaroMark = "x" | "o";
export type CaroPhase = "playing" | "finished";

export type CaroOptions = {
  winLength: number;
};

export type CaroAction =
  | { type: "place"; x: number; y: number }
  | { type: "surrender"; round: number }
  | { type: "rematch" };

export type CaroState = {
  matchId: string;
  players: readonly Player[];
  board: Record<string, CaroMark>;
  currentPlayerId: string;
  scores: Record<string, number>;
  phase: CaroPhase;
  winnerId: string | null;
  surrenderedBy: string | null;
  winningLine: string[];
  lastMove: string | null;
  moveCount: number;
  round: number;
  winLength: number;
};

export type CaroView = Omit<CaroState, "players" | "board"> & {
  players: Player[];
  marks: Record<string, CaroMark>;
};

export function cellKey(x: number, y: number) { return `${x},${y}`; }
export function parseCellKey(key: string) {
  const [x, y] = key.split(",").map(Number);
  return { x, y };
}
