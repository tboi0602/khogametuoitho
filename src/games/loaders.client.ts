import type { GameClientModule } from "@/core/game/client";
import type { GameId } from "./catalog";

type Loader = () => Promise<{ default: GameClientModule }>;

// Each game is code-split; only the chosen one is downloaded on /play.
export const gameLoaders: Partial<Record<GameId, Loader>> = {
  "mist-herd": () => import("./mist-herd"),
  "bleach-vs-naruto": () => import("./bleach-vs-naruto"),
  "chaos-world": () => import("./chaos-world") as unknown as ReturnType<Loader>,
  "sky-cup": () => import("./sky-cup") as unknown as ReturnType<Loader>,
  "block-duel": () => import("./block-duel") as unknown as ReturnType<Loader>,
  "tank-maze": () => import("./tank-maze") as unknown as ReturnType<Loader>,
  caro: () => import("./caro") as unknown as ReturnType<Loader>,
  "tien-len": () => import("./tien-len") as unknown as ReturnType<Loader>,
};
