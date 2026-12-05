import type { ComponentType } from "react";
import type { Transport } from "@/core/network/transport";
import type { Player } from "./contracts";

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
  onExit: () => void;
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
  defaultOptions: O;
  Options?: ComponentType<GameOptionsProps<O>>;
  Game: ComponentType<GameViewProps<O>>;
};
