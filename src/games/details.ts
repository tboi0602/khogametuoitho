import type { ComponentType } from "react";
import type { GameId } from "./catalog";
import TankMazeDetail from "./tank-maze/Detail";
import CaroDetail from "./caro/Detail";
import TienLenDetail from "./tien-len/Detail";
import FightDetail from "./bleach-vs-naruto/Detail";
import MistDetail from "./mist-herd/Detail";
import PaintDetail from "./tron-trong-tranh/Detail";
import VeDoanTuDetail from "./ve-doan-tu/Detail";
import LatDatDetail from "./lat-dat/Detail";
import LongTiengDetail from "./long-tieng/Detail";
import FartTogetherDetail from "./fart-together/Detail";

// Landing content per playable game, rendered by /games/[gameId]/.
export const gameDetails: Partial<Record<GameId, ComponentType<{ roomEntry: React.ReactNode }>>> = {
  "fart-together": FartTogetherDetail,
  "lat-dat": LatDatDetail,
  "ve-doan-tu": VeDoanTuDetail,
  "long-tieng": LongTiengDetail,
  "mist-herd": MistDetail,
  "tron-trong-tranh": PaintDetail,
  "bleach-vs-naruto": FightDetail,
  "tank-maze": TankMazeDetail,
  caro: CaroDetail,
  "tien-len": TienLenDetail,
};
