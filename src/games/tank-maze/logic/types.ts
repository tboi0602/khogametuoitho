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
  /** Absolute aim angle used by pointer controls. Keyboard controls omit it. */
  aimAngle?: number;
};

export type WeaponKind = "laser" | "shotgun" | "gatling" | "homing" | "frag" | "mine" | "deathray" | "teleport" | "ricochet" | "cloaked" | "nuclear";
export type Pickup = Vec2 & { id: number; kind: WeaponKind };
export type LaserBeam = { id: number; ownerId: string; points: Vec2[]; age: number; kind?: "laser" | "deathray" };
export type Mine = Vec2 & { id: number; ownerId: string; age: number; triggeredBy: string | null; triggerX: number; triggerY: number };
export type Blast = Vec2 & { id: number; ownerId: string; age: number; nuclear?: boolean; radius?: number; fragments?: boolean };

export type Tank = {
  weapon: WeaponKind | null;
  ammo: number;
  playerId: string;
  seat: number;
  name: string;
  x: number;
  y: number;
  angle: number;
  alive: boolean;
  cooldown: number;
  triggerHeld: boolean;
  charge: number;
  teleportAnchor?: Vec2;
  teleportBulletId?: number;
  nuclearTarget?: Vec2;
};

export type Bullet = {
  kind?: WeaponKind;
  sourceWeapon?: WeaponKind;
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  fragment?: boolean;
  stopped?: boolean;
  fragmentWallDelay?: number;
  piercedWalls?: number[];
  targetSeat?: number;
};

export type Maze = {
  seed: number;
  width: number;
  height: number;
  cellSize: number;
  walls: Rect[];
  spawns: Array<Vec2 & { angle: number }>;
};

export type TankMazeSettings = { roundSeconds: number; seed: number; timedRounds?: boolean; winningScore?: number; weapons?: WeaponKind[]; moveSpeed?: number; turnSpeed?: number; pickupSeconds?: number };

export type TankMazeState = {
  eliminations: { victimId: string; sourceId: string; weapon?: WeaponKind }[];
  roundWinnerId?: string | null;
  matchId: string;
  players: readonly Player[];
  settings: TankMazeSettings;
  maze: Maze;
  round: number;
  phase: "playing" | "round-end" | "finished" | "paused";
  tanks: Tank[];
  bullets: Bullet[];
  lasers: LaserBeam[];
  mines: Mine[];
  blasts: Blast[];
  scores: Record<string, number>;
  inputs: Record<string, TankInput>;
  roundTime: number;
  nextRoundIn: number;
  nextBulletId: number;
  pickups: Pickup[];
  pickupTimer: number;
  nextPickupId: number;
  result: GameResult | null;
};

export type TankMazeView = Pick<TankMazeState, "matchId" | "maze" | "round" | "phase" | "tanks" | "bullets" | "lasers" | "mines" | "blasts" | "scores" | "roundTime" | "result" | "pickups" | "eliminations" | "roundWinnerId">;
