import type { ComponentType } from "react";
import type { GameId } from "./catalog";
import BlockDuelDetail from "./block-duel/Detail";
import TankMazeDetail from "./tank-maze/Detail";
import CaroDetail from "./caro/Detail";
import TienLenDetail from "./tien-len/Detail";

// Landing content per playable game, rendered by /games/[gameId]/.
export const gameDetails: Partial<Record<GameId, ComponentType>> = {
  "tank-maze": TankMazeDetail,
  "block-duel": BlockDuelDetail,
  caro: CaroDetail,
  "tien-len": TienLenDetail,
};
