import type { ComponentType } from "react";
import type { GameId } from "./catalog";
import BlockDuelDetail from "./block-duel/Detail";
import TankMazeDetail from "./tank-maze/Detail";
import CaroDetail from "./caro/Detail";
import TienLenDetail from "./tien-len/Detail";
import FightDetail from "./bleach-vs-naruto/Detail";
import ChaosWorldDetail from "./chaos-world/Detail";
import CupDetail from "./sky-cup/Detail";
import MistDetail from "./mist-herd/Detail";

// Landing content per playable game, rendered by /games/[gameId]/.
export const gameDetails: Partial<Record<GameId, ComponentType<{ roomEntry: React.ReactNode }>>> = {
  "mist-herd": MistDetail,
  "bleach-vs-naruto": FightDetail,
  "chaos-world": ChaosWorldDetail,
  "sky-cup": CupDetail,
  "tank-maze": TankMazeDetail,
  "block-duel": BlockDuelDetail,
  caro: CaroDetail,
  "tien-len": TienLenDetail,
};
