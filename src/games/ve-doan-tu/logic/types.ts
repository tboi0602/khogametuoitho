import type { Player, PlayerId } from "@/core/game/contracts";
import type { Op } from "./canvas-ops";
import type { Delta } from "./op-log";
import type { WordCategoryId } from "./words/categories";
import type { WordEntry } from "./words/types";

export type Phase = "picking" | "drawing" | "reveal" | "final";

export type GameMode = "classic" | "relay" | "stitch";

export type RulesConfig = {
  mode: GameMode;
  rounds: number;
  /** Stitch mode: how many people in a row draw each picture. */
  parts: number;
  drawSeconds: number;
  pickSeconds: number;
  hints: number;
  choices: "1" | "3";
  level: "easy" | "mixed";
  categories: WordCategoryId[];
  customWords: string[];
  customMode: "mix" | "only";
};

export type RuntimeSettings = {
  rules: RulesConfig;
  pool: readonly WordEntry[];
  now: () => number;
  connected?: () => Player[];
  roundPlayers?: () => Player[];
  onWordUsed?: (entry: WordEntry) => void;
};

export type LogEntryInternal = {
  id: number;
  kind: "guess" | "ok" | "close" | "solverChat" | "hint" | "system";
  senderId?: PlayerId;
  senderName?: string;
  text: string;
  points?: number;
  /** If set, only visible to this player (e.g., close guess hint). */
  onlyFor?: PlayerId;
};

export type LogItem = {
  id: number;
  kind: "guess" | "ok" | "close" | "solverChat" | "hint" | "system";
  senderId?: PlayerId;
  senderName?: string;
  text: string;
  points?: number;
};

export type PlayerRow = {
  id: PlayerId;
  name: string;
  seat: number;
  score: number;
  turnDelta: number;
  guessed: boolean;
  connected: boolean;
  correctCount: number;
};

export type WordChoice = {
  id: string;
  text: string;
  category: WordEntry["c"];
};

export type AckCursor = {
  turn: number;
  ops: number;
  log: number;
  scoresRev: number;
};

export type State = {
  matchId: string;
  players: Player[];
  rules: RulesConfig;
  pool: WordEntry[];
  usedInMatch: Set<string>;
  random: () => number;
  now: () => number;
  connected?: () => Player[];
  roundPlayers?: () => Player[];
  onWordUsed?: (entry: WordEntry) => void;

  phase: Phase;
  round: number;
  /** 1-based overall turn counter across the match */
  turn: number;
  /** Index into `turnOrder` for current round */
  turnIndexInRound: number;
  turnOrder: PlayerId[];
  drawerId: PlayerId;

  phaseStartedAt: number;
  phaseEndsAt: number | null;
  drawDurationMs: number;

  /** Choices offered to drawer during `picking` */
  choices: WordEntry[];
  /** Active secret word during `drawing` and `reveal` */
  secretWord: WordEntry | null;
  revealedIndices: Set<number>;
  hintSchedule: number[];
  nextHintIdx: number;

  /** Scores & turn tracking */
  scores: Record<PlayerId, number>;
  correctCounts: Record<PlayerId, number>;
  turnDeltas: Record<PlayerId, number>;
  /** Guessers who solved this turn, in order */
  solvedOrder: PlayerId[];
  /** Non-drawer active players eligible to guess this turn */
  eligibleGuessers: Set<PlayerId>;
  scoresRev: number;

  /** Append-only drawing operations for current turn */
  ops: Op[];
  /** Append-only log entries (kept up to 200) */
  log: LogEntryInternal[];
  nextLogId: number;

  /** Per-player delta acks and rate limits */
  acked: Record<PlayerId, AckCursor>;
  lastGuessAt: Record<PlayerId, number>;
  opWindowStart: number;
  opWindowCount: number;

  abortedReason: string | null;
};

export type Action =
  | { type: "pick"; index: number }
  | { type: "op"; ops: Op[] }
  | { type: "guess"; text: string }
  | { type: "ack"; turn: number; ops: number; log: number; scoresRev: number }
  | { type: "resync"; turn: number; ops: number; log: number };

export type View = {
  matchId: string;
  phase: Phase;
  round: number;
  rounds: number;
  turn: number;
  turns: number;
  drawerId: PlayerId;
  endsInMs: number | null;
  category: WordEntry["c"] | null;
  mask: string;
  word: string | null;
  choices: WordChoice[] | null;
  players?: PlayerRow[];
  scoresRev: number;
  ops: Delta<Op>;
  log: Delta<LogItem>;
  abortedReason: string | null;
};
