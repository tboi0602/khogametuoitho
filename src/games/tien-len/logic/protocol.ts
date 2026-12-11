import type { Card, Combo } from "./cards";
import type { Move, Result, Seat } from "./match";
import type { Settings } from "./settings";

export type TurnAction = Move & { number: number; revision: number };
export type PlayerView = {
  you: string; settings: Settings; error: string;
  match: {
    number: number; revision: number; turn: string; required: Card | null; remainingMs: number;
    players: (Seat & { count: number; passed: boolean; place: number | null; chop: number; connected: boolean })[];
    hand: Card[]; table: { player: string; combo: Combo } | null; result: Result | null;
  };
};
