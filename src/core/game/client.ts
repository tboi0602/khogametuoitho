import type { ComponentType, ReactNode } from "react";
import type { Transport } from "@/core/network/transport";
import type { Player } from "./contracts";
import type { RulesSchema } from "./rules-schema";
import type { RoomState } from "../room/room";

export type GameLoungeProps = {
  room: RoomState;
  playerId: string;
  host: boolean;
  transport: Transport | null;
  onChange: (value: unknown) => void;
  onStart: () => Promise<void>;
  onExit: () => void;
};

export type PlayMode = "local" | "host" | "guest";

export type GameViewProps<O> = {
  mode: PlayMode;
  players: Player[];
  playerId: string;
  sessionId: string;
  matchId: string;
  seed: number;
  transport?: Transport | null;
  options: O;
  rulesConfig?: unknown;
  onExit: () => void;
  /** Host only: admit queued members exactly at a round boundary. */
  getRoundPlayers?: () => Player[];
  /** Authority-only roster observation, without subscribing to lobby protocol. */
  getConnectedPlayers?: () => Player[];
  onMatchEnd?: () => void;
  /** Host only. Checks current release rules and connected seats before starting another match. */
  onNextRound?: (restart?: () => Promise<boolean>) => Promise<boolean>;
  /** Host only. Returns the room to the pre-match lounge / room setup screen. */
  onOpenLounge?: () => void;
  /** Host only. Updates settings from an in-game configuration station. */
  onRulesChange?: (value: unknown) => void;
  /** Online only. Live list of currently connected player IDs in the room. */
  connectedPlayerIds?: string[];
  /** Reserved seats whose room link is down, independent of the match simulation. */
  awayPlayerIds?: string[];
};

// Game-specific pre-match settings shown in the shared lobby (controls, difficulty...).
export type GameOptionsProps<O> = {
  lobby?: { room: RoomState; playerId: string; onAppearance: (value: unknown) => void };
  online: boolean;
  localPlayers: number;
  value: O;
  onChange: (next: O) => void;
};

export type GamePreMatchProps<O> = {
  mode: PlayMode;
  players: Player[];
  playerId: string;
  options: O;
  /** Local only: players who confirmed before passing the turn. */
  readyPlayerIds: string[];
  onPlayersChange: (players: Player[]) => void;
  onReady: (playerId?: string) => void;
  /** Online host only: start now, without waiting for everyone to pick. */
  onStart?: () => void;
  canStart?: boolean;
  onExit: () => void;
};

// What every game folder default-exports from its index.ts for the /play lobby.
export type GameClientModule<O = unknown> = {
  /** Game-owned create/join screen. `Preparation` then shows from the moment the room exists. */
  Entry?: ComponentType<EntryProps>;
  Preparation?: ComponentType<PreparationProps>;
  parseAppearance?: (value: unknown) => unknown;
  Lounge?: ComponentType<GameLoungeProps>;
  supportsRoundQueue?: boolean;
  /** Reuse the current P2P room for a new match without returning to the lobby. */
  supportsInPlaceRematch?: boolean;
  /** When true, the game renders `onOpenLounge` inside its own UI instead of the floating shell button. */
  handlesLoungeAction?: boolean;
  defaultOptions: O;
  Options?: ComponentType<GameOptionsProps<O>>;
  PreMatch?: ComponentType<GamePreMatchProps<O>>;
  Game: ComponentType<GameViewProps<O>>;
  /** Strip one-match choices before persisting settings or replaying. */
  freshRules?: (value: unknown) => unknown;
  defaultRulesConfig?: unknown;
  rulesSchema?: RulesSchema;
  RulesEditor?: ComponentType<{schema: RulesSchema; value: unknown; onChange: (value: unknown) => void; readOnly?: boolean; online: boolean; occupied?: number}>;
  roomCapacity?: (value: unknown) => number;
  /** Players the chosen rules need, when more than the game's own minimum. */
  roomMinimum?: (value: unknown) => number;
};

export type EntryProps = {
  name: string;
  onName: (value: string) => void;
  remember: boolean;
  onRemember: (value: boolean) => void;
  code: string;
  onCode: (value: string) => void;
  /** Opened from an invite link. */
  invited: boolean;
  connecting: boolean;
  connectionFailed: boolean;
  error: string;
  /** Online rooms are currently released for this game. */
  open: boolean;
  /** Why rooms cannot be opened right now, while that is being checked. */
  notice: string | null;
  onCreate: () => void;
  onJoin: () => void;
};

/** Optional game-owned layout after the shared invitation step, or for the whole lobby when the game has an `Entry`. */
export type PreparationProps = {
  onKick?: (id: string) => void;
  linkDown?: boolean;
  options: ReactNode;
  rules: ReactNode;
  room: RoomState | null;
  playerId: string;
  inviteUrl: string;
  canStart: boolean;
  onStart: () => void;
  onExit: () => void;
  localName: string;
  onName: (value: string) => void;
};
