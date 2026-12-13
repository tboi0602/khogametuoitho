import { createMaze } from "../logic/maze";
import type { Maze, TankMazeView } from "../logic/types";

type CompactView = Omit<TankMazeView, "maze"> & { seed: number; spawnCount: number };

// This version describes the procedural map algorithm in makeTanks.
// Bump the id if generation or spawn rules change.
export function createMazeCodec() {
  let cached: Maze | undefined;
  return {
    id: "tank-map-v1",
    encode(view: TankMazeView) {
      const { maze, ...dynamic } = view;
      return { ...dynamic, seed: maze.seed, spawnCount: maze.spawns.length };
    },
    decode(raw: unknown): TankMazeView | null {
      if (!raw || typeof raw !== "object") return null;
      const { seed, spawnCount, ...dynamic } = raw as CompactView;
      if (!Number.isSafeInteger(seed) || !Number.isInteger(spawnCount) || spawnCount < 3 || spawnCount > 10) return null;
      if (!cached || cached.seed !== seed || cached.spawns.length !== spawnCount) {
        cached = createMaze(seed, undefined, undefined, 80, spawnCount);
      }
      return { ...dynamic, maze: cached };
    },
  };
}
