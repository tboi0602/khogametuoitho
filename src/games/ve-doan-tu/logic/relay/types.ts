import type { Player, PlayerId } from "@/core/game/contracts";
import type { Op } from "../canvas-ops";
import type { Delta } from "../op-log";
import type { GameMode, RulesConfig } from "../types";
import type { InkLog } from "./ink-log";
import type { RelayPlan } from "./rotation";

/** Relay: write → (draw → guess)*. Stitch: write → draw*. Both end with recap → final. */
export type RelayPhase = "write" | "draw" | "guess" | "recap" | "final";

export type ChainEntry =
  | { kind: "text"; playerId: PlayerId; text: string; skipped: boolean }
  | { kind: "drawing"; playerId: PlayerId; ink: InkLog };

/** One notebook passed around the table. entries[k] was made at step k. */
export type Chain = { ownerId: PlayerId; entries: ChainEntry[] };

export type RelayState = {
  matchId: string;
  players: Player[];
  rules: RulesConfig;
  plan: RelayPlan;
  now: () => number;
  connected?: () => Player[];

  phase: RelayPhase;
  /** 0 = write; `plan` says who holds which notebook afterwards. */
  step: number;
  phaseEndsAt: number | null;
  chains: Chain[];
  suggestions: Record<PlayerId, string[]>;
  /** Text handed in during the current step. */
  texts: Record<PlayerId, string>;
  /** Drawings being received during the current step. */
  inks: Record<PlayerId, InkLog>;
  submitted: Set<PlayerId>;
  recap: { chain: number; shown: number };

  /** Ops each player confirmed, by drawing id. */
  delivered: Record<PlayerId, Record<string, number>>;
  awaySince: Record<PlayerId, number>;
  /** Changes whenever something everyone should see changes. */
  rev: number;
  abortedReason: string | null;
};

export type RelayAction =
  | { type: "text"; step: number; text: string }
  /** Appends ops starting at `base`; resending the same range is harmless. */
  | { type: "ink"; step: number; base: number; ops: Op[] }
  | { type: "ink-done"; step: number; total: number }
  | { type: "have"; items: [id: string, count: number][] }
  | { type: "next"; chain: number; shown: number }
  | { type: "finish" };

export type RelayPlayerRow = {
  id: PlayerId;
  name: string;
  seat: number;
  connected: boolean;
  done: boolean;
};

export type RecapEntry =
  | { kind: "text"; playerId: PlayerId; text: string; skipped: boolean }
  | { kind: "drawing"; playerId: PlayerId; id: string; total: number };

export type RecapChain = { ownerId: PlayerId; entries: RecapEntry[] };

export type DrawingDelta = Delta<Op> & { id: string };

export type RelayView = {
  matchId: string;
  mode: GameMode;
  phase: RelayPhase;
  step: number;
  steps: number;
  endsInMs: number | null;
  /** Seat allowed to move the recap along. */
  leaderId: PlayerId;
  players: RelayPlayerRow[];
  submitted: boolean;
  suggestions: string[];
  /** Word to draw. */
  prompt: string | null;
  /** Drawing to guess. */
  picture: { id: string; total: number } | null;
  /** Stitch: earlier parts needed to show the strip above the board. Null on the first part. */
  above: { id: string; total: number }[] | null;
  /** How many of the viewer's own ops arrived this step. */
  inkCount: number;
  recap: { chain: number; shown: number; entries: number; chains: RecapChain[] } | null;
  drawings: DrawingDelta[];
  abortedReason: string | null;
};
