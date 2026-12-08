export type PlayerId = string;

export type Player = {
  id: PlayerId;
  name: string;
  seat: number;
  character?: string;
};

export type GameResult = {
  matchId: string;
  outcome: "completed" | "draw" | "aborted";
  standings: Array<{
    playerId: PlayerId;
    rank: number | null;
    score?: number;
    status: "finished" | "left" | "disconnected";
  }>;
  reason?: string;
};

export type CreateContext<C> = {
  matchId: string;
  players: readonly Player[];
  settings: C;
  random: () => number;
};

export interface BaseRules<S, A, V, C> {
  create(context: CreateContext<C>): S;
  parseAction(raw: unknown): A | null;
  apply(state: S, playerId: PlayerId, action: A, nowMs: number): boolean;
  getPlayerView(state: S, playerId: PlayerId): V;
  getResult(state: S): GameResult | null;
}

export type GameRules<S, A, V, C> = BaseRules<S, A, V, C> & (
  | { mode: "realtime"; step(state: S, fixedDtSeconds: number, nowMs: number): void }
  | { mode: "turn-based"; getNextDeadline?(state: S): number | null; onDeadline?(state: S, nowMs: number): void }
);

export type RealtimeGameRules<S, A, V, C> = BaseRules<S, A, V, C> & {
  mode: "realtime";
  step(state: S, fixedDtSeconds: number, nowMs: number): void;
};
