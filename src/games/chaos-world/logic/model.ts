import type { Player } from "@/core/game/contracts";
import type { Weapon } from "./arena";
import type { ArenaId } from "./arenas";
import type { Point } from "./ragdoll";
import type { Settings } from "./settings";

export type Body = { x: number; y: number; vx: number; vy: number; lock: number };
export type Position = { x: number; y: number };
export type Input = { move: number; aimX: number; aimY: number; jump: boolean; attack: boolean; special: boolean; use: boolean; toss: boolean; brace: boolean };
export const idle: Input = { move: 0, aimX: 1, aimY: 0, jump: false, attack: false, special: false, use: false, toss: false, brace: false };
export type Fighter = Body & {
  player: Player; hp: number; energy: number; weapon: Weapon | null; points: Point[];
  input: Input; presses: Input; cooldown: number; timeout: number;
  grounded: boolean; gravityX: number; gravityY: number; gravityTime: number;
  stun: number; grab: string | null;
  skillCooldown: number; swing: number;
  stride: number; facing: number; coyote: number; jumpBuffer: number;
  lean: number; spin: number; guard: number; chill: number; stagger: number;
  windup: { time: number; total: number; weapon: Weapon | null } | null;
  grip: { angle: number; speed: number; last: Position | null; weapon: Weapon | null; contacts: string[] };
  meleeRecovery: number;
};
export type Item = Body & { id: number; weapon: Weapon | null; thrown: number; owner: string | null; pickupLock?: number };
export type Projectile = Body & { id: number; weapon: Weapon; owner: string; life: number; damageScale: number; radius: number };
export type Field = { x: number; y: number; life: number; tick: number };
export type Rope = { owner: string; target: string | null; x: number; y: number; life: number };
export type Gate = { owner: string; side: number; x: number; y: number; dx: number; dy: number };
export type EffectKind = Weapon | "fist" | "hit" | "ko" | "pickup" | "crane" | "throw" | "warp" | "stumble" | "muzzle";
export type EffectStyle = { kind: EffectKind; dx?: number; dy?: number; reach?: number; strong?: boolean; damage?: number; impact?: number };
export type Flash = EffectStyle & { id: number; x: number; y: number; life: number; duration: number; color: string };
export type World = {
  matchId: string; arenaId: ArenaId; randomState: number;
  fighters: Fighter[]; items: Item[]; projectiles: Projectile[]; vortices: Field[]; ropes: Rope[]; gates: Gate[];
  flashes: Flash[]; time: number; winner: string | null; ended: boolean; practice: boolean;
  rematchIn: number; rematchBlocked: boolean;
  settings: Settings; crane: number; nextItem: number; nextProjectile: number; nextEffect: number; supply: number; hitStop: number;
};
export const distance = (a: {x: number; y: number}, b: {x: number; y: number}) => Math.hypot(a.x - b.x, a.y - b.y);
