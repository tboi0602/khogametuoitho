import type { ComponentType } from "react";

export const gameLoaders: Record<string, () => Promise<{ default: ComponentType<never> }>> = {
  "tank-maze": () => import("@/games/tank-maze/client-entry") as Promise<{ default: ComponentType<never> }>,
};
