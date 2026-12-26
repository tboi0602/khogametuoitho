"use client";
import { createContext } from "react";
import type { ArenaId } from "../../logic/mode";

export type ArenaMeta = { id: ArenaId; image: string; accent: string };

export const ARENA_VISUALS: Record<ArenaId, ArenaMeta> = {
  "coal-express": {
    id: "coal-express",
    image: "/games/lat-dat/arenas/coal-express.webp",
    accent: "#ef9e3e",
  },
  "sky-ruins": {
    id: "sky-ruins",
    image: "/games/lat-dat/arenas/sky-ruins.webp",
    accent: "#4aa3e8",
  },
  "floating-construction": {
    id: "floating-construction",
    image: "/games/lat-dat/arenas/floating-construction.webp",
    accent: "#e59238",
  },
  "sky-archipelago": {
    id: "sky-archipelago",
    image: "/games/lat-dat/arenas/sky-archipelago.webp",
    accent: "#2eb89b",
  },
};

export const SelectedArenaContext = createContext<(map: ArenaId) => void>(() => {});
