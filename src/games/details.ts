import type { ComponentType } from "react";
import type { GameId } from "./catalog";
import TankMazeDetail from "./tank-maze/Detail";
import CaroDetail from "./caro/Detail";
import TienLenDetail from "./tien-len/Detail";
import FightDetail from "./bleach-vs-naruto/Detail";
import MistDetail from "./mist-herd/Detail";

// Landing content per playable game, rendered by /games/[gameId]/.
export const gameDetails: Partial<Record<GameId, ComponentType<{ roomEntry: React.ReactNode }>>> = {
  "mist-herd": MistDetail,
  "bleach-vs-naruto": FightDetail,
  "tank-maze": TankMazeDetail,
  caro: CaroDetail,
  "tien-len": TienLenDetail,
};
