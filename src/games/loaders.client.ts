import type { GameClientModule } from "@/core/game/client";
import type { GameId } from "./catalog";

type Loader = () => Promise<{ default: GameClientModule }>;

// Each game is code-split; only the chosen one is downloaded on /play.
export const gameLoaders: Partial<Record<GameId, Loader>> = {
  "fart-together": () => import("./fart-together") as unknown as ReturnType<Loader>,
  "lat-dat": () => import("./lat-dat") as unknown as ReturnType<Loader>,
  "ve-doan-tu": () => import("./ve-doan-tu"),
  "long-tieng": () => import("./long-tieng"),
  "mist-herd": () => import("./mist-herd"),
  "tron-trong-tranh": () => import("./tron-trong-tranh"),
  "bleach-vs-naruto": () => import("./bleach-vs-naruto"),
  "tank-maze": () => import("./tank-maze") as unknown as ReturnType<Loader>,
  caro: () => import("./caro") as unknown as ReturnType<Loader>,
  "tien-len": () => import("./tien-len") as unknown as ReturnType<Loader>,
};
