"use client";
import { createContext } from "react";
import type { ArenaId } from "../../logic/mode";

export type ArenaMeta = { id: ArenaId; image: string; accent: string };

export const ARENA_VISUALS: Record<ArenaId, ArenaMeta> = {
  "mango-orchard": {
    id: "mango-orchard",
    image: "/games/lat-dat/arenas/mango-orchard.webp",
    accent: "#f4b12e",
  },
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
  "museum-heist": {
    id: "museum-heist",
    image: "/games/lat-dat/arenas/museum-heist.webp",
    accent: "#a855f7",
  },
  "bomb-tag": {
    id: "bomb-tag",
    image: "/games/lat-dat/arenas/bomb-tag.webp",
    accent: "#ef4444",
  },
};

export const SelectedArenaContext = createContext<(map: ArenaId) => void>(() => {});
