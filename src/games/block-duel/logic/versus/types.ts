import type { Player } from "@/core/game/contracts";
import type { Action, State } from "../types";
import type { Garbage } from "./garbage";

export type DuelInput = Exclude<Action,"start" | "restart" | "pause">;
export type DuelAction =
  | { type: "ready" | "rematch" | "surrender"; series: number; round: number }
  | { type: "input"; series: number; round: number; seq: number; input: DuelInput };
export type DuelPlayer = {
  completedStats: MatchStats;
  player: Player; game: State; pending: Garbage[]; sent: number; received: number; cancelled: number;
  wins: number; ready: boolean; rematch: boolean; disconnectedAt: number | null; lastSeq: number;
  targetId: string | null; targetingLoad: number; targetedAt: number; eliminated: boolean; withdrawn: boolean; placement: number | null;
};
export type DuelPhase = "loading" | "countdown" | "playing" | "round-end" | "finished";
export type DuelState = {
  matchId: string; seed: number; garbageRng: number; players: DuelPlayer[];
  series: number; round: number; phase: DuelPhase; clock: number; nextIn: number;
  target: number; winner: string | null; roundWinner: string | null;
  reason: "topout" | "disconnect" | "surrender" | "draw" | null;
};
export type PublicBoard = Pick<State,"board" | "active" | "status">;
export type MatchStats={sent:number;received:number;cancelled:number;pieces:number;lines:number;seconds:number};
export type MatchStanding={
  player:Player;rank:number|null;wins:number;stats:MatchStats;apm:number|null;pps:number|null;
  status:"playing"|"eliminated"|"withdrawn"|"disconnected"|"winner"|"finished";
};
export type OpponentView = {
  player: Player; board: PublicBoard; wins: number; pending: number; sent: number;
  eliminated: boolean; withdrawn: boolean; disconnected: boolean; placement: number | null;
};
export type DuelView = {
  standings:MatchStanding[];
  series: number; round: number; phase: DuelPhase; clock: number; nextIn: number; target: number;
  winner: string | null; roundWinner: string | null; reason: DuelState["reason"];
  own: State; opponents: OpponentView[];
  player: Player; wins: number; pending: Garbage[]; sent: number; received: number; cancelled: number;
  ack: number; ready: boolean; rematch: boolean; rematchReady: number; rematchRequired: number; canRematch: boolean;
  targetId: string | null; alive: number; total: number; eliminated: boolean; withdrawn: boolean; placement: number | null;
};
