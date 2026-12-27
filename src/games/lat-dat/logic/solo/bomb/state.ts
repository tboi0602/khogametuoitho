import { RAPIER, worldGroups, type RigidBody, type World } from "../../physics";
import { DEFAULT_BOMB_BONUS, DEFAULT_BOMB_STUN, type BombSettings } from "../../mode";
import type { BombMineSpec } from "../maps/bomb-tag";

export const BOMB_PASS_IMMUNITY = 0.8;
export const BOMB_PASS_RADIUS = 1.4;
export const BOMB_BLAST_RADIUS = 5.8;
export const BOMB_HOLDER_SPEED = 1 + DEFAULT_BOMB_BONUS / 100;
export const BOMB_RANDOM_MIN = 10;
export const BOMB_RANDOM_MAX = 22;

export type BombItem = {
  id: number;
  holder: string;
  timer: number;
  maxTimer: number;
  hidden: boolean;
  immuneUntil: number;
  lastFrom: string;
};

export type BombBlast = {
  id: number;
  at: [number, number, number];
  time: number;
  victim: string;
};

export type BombRoundAward = {
  id: string;
  place: 1 | 2 | 3;
  bonus: number;
};

export type BombTagState = {
  spec: BombMineSpec;
  bombs: BombItem[];
  blasts: BombBlast[];
  nextThrow: Map<string, number>;
  nextBombId: number;
  nextBlastId: number;
  assignDelay: number;
  duration: number;
  count: number;
  holderSpeed: number;
  stunSeconds: number;
  /** Current bomb-detonation wave inside this round (1, 2, 3...). */
  wave: number;
  /** Current active half-width of the shrinking molten hazard walls (meters). */
  currentHalf: number;
  /** Target half-width the molten hazard walls smoothly shrink toward. */
  targetHalf: number;
  /** Kinematic Rapier bodies for the 4 shrinking lava/rock barrier walls. */
  walls: { north: RigidBody; south: RigidBody; east: RigidBody; west: RigidBody };
  /** Order in which players were eliminated this round (first out -> last out). */
  elimOrder: string[];
  /** Podium point awards given at the end of the round (+3 / +2 / +1). */
  roundAwards: BombRoundAward[];
};

const WALL_THICK = 2.0;

function makeWallBody(world: World, x: number, y: number, z: number, hx: number, hy: number, hz: number) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.5).setRestitution(0.2).setCollisionGroups(worldGroups),
    body,
  );
  return body;
}

export function newBombTag(
  world: World,
  spec: BombMineSpec,
  settings: BombSettings,
  roundNumber: number,
): BombTagState {
  // Each new round also starts slightly narrower so even 2-player matches feel progressively tighter!
  const roundStep = Math.max(1.8, (spec.half - spec.minHalf) * 0.16);
  const startHalf = Math.max(spec.minHalf + 2.5, spec.half - (roundNumber - 1) * roundStep);
  const wallY = spec.wallH / 2;
  const wallHalfH = wallY;
  const spanHalf = spec.half + 4;
  const offset = startHalf + WALL_THICK / 2;

  return {
    spec,
    bombs: [],
    blasts: [],
    nextThrow: new Map(),
    nextBombId: 1,
    nextBlastId: 1,
    assignDelay: 0.5,
    duration: settings.duration,
    count: settings.count,
    stunSeconds: settings.stunSeconds ?? DEFAULT_BOMB_STUN,
    holderSpeed: settings.speedBonus === undefined ? BOMB_HOLDER_SPEED : 1 + settings.speedBonus / 100,
    wave: 1,
    currentHalf: startHalf,
    targetHalf: startHalf,
    walls: {
      north: makeWallBody(world, 0, wallY, -offset, spanHalf, wallHalfH, WALL_THICK / 2),
      south: makeWallBody(world, 0, wallY, offset, spanHalf, wallHalfH, WALL_THICK / 2),
      east: makeWallBody(world, offset, wallY, 0, WALL_THICK / 2, wallHalfH, spanHalf),
      west: makeWallBody(world, -offset, wallY, 0, WALL_THICK / 2, wallHalfH, spanHalf),
    },
    elimOrder: [],
    roundAwards: [],
  };
}
