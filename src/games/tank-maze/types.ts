import type { GameResult, Player } from "@/core/game/contracts";

export type Vec2 = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };

export type TankInput = {
  seq: number;
  forward: boolean;
  backward: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  fire: boolean;
};

export type Tank = {
  playerId: string;
  seat: number;
  name: string;
  x: number;
  y: number;
  angle: number;
  alive: boolean;
  cooldown: number;
};

export type Bullet = {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
};

export type Maze = {
  seed: number;
  width: number;
  height: number;
  cellSize: number;
  walls: Rect[];
  spawns: Array<Vec2 & { angle: number }>;
};

export type TankMazeSettings = { targetScore: number; roundSeconds: number; seed: number };

export type TankMazeState = {
  matchId: string;
  players: readonly Player[];
  settings: TankMazeSettings;
  maze: Maze;
  round: number;
  phase: "playing" | "round-end" | "finished" | "paused";
  tanks: Tank[];
  bullets: Bullet[];
  scores: Record<string, number>;
  inputs: Record<string, TankInput>;
  roundTime: number;
  nextRoundIn: number;
  nextBulletId: number;
  result: GameResult | null;
};

export type TankMazeView = Pick<TankMazeState, "matchId" | "maze" | "round" | "phase" | "tanks" | "bullets" | "scores" | "roundTime" | "result">;
