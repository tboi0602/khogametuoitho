import type { ComponentType } from "react";
import type { Transport } from "@/core/network/transport";
import type { Player } from "./contracts";
import type { RulesSchema } from "./rules-schema";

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
  /** Host only: commit ready queued members exactly at a round boundary. */
  getRoundPlayers?: () => Player[];
  /** Authority-only roster observation, without subscribing to lobby protocol. */
  getConnectedPlayers?: () => Player[];
  onMatchEnd?: () => void;
};

// Game-specific pre-match settings shown in the shared lobby (controls, difficulty...).
export type GameOptionsProps<O> = {
  online: boolean;
  localPlayers: number;
  value: O;
  onChange: (next: O) => void;
};

// What every game folder default-exports from its index.ts for the /play lobby.
export type GameClientModule<O = unknown> = {
  supportsRoundQueue?: boolean;
  defaultOptions: O;
  Options?: ComponentType<GameOptionsProps<O>>;
  Game: ComponentType<GameViewProps<O>>;
  defaultRulesConfig?: unknown;
  rulesSchema?: RulesSchema;
};
