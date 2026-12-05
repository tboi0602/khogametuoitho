import type { ComponentType } from "react";
import type { GameId } from "./catalog";
import TankMazeDetail from "./tank-maze/Detail";

// Landing content per playable game, rendered by /games/[gameId]/.
export const gameDetails: Partial<Record<GameId, ComponentType>> = {
  "tank-maze": TankMazeDetail,
};
