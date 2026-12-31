import { ready, type Recovery } from "./recovery";
import type { ImpulseJoint } from "@dimforge/rapier3d-compat";
import type { RigidBody } from "../physics";
import type { Side } from "./anatomy";
import type { Ragdoll } from "./body";
import type { SitPhase } from "./sit-pose";
import type { Climb } from "./climb";

/** Special ragdoll animation pose overrides used by Museum Heist (admire, sit, dance, 4-stage heist & arrest carry). */
export type RagdollPose =
  | { kind: "admire" }
  | {
      kind: "sit";
      at: readonly [number, number, number];
      yaw: number;
      phase: SitPhase;
      progress: number;
      from: readonly [number, number, number];
      fromYaw: number;
      seatTop?: number;
    }
  | { kind: "dance" }
  | { kind: "uv-hold" }
  | { kind: "heist-photo"; progress: number }
  | { kind: "heist-draw" }
  | { kind: "heist-takeoff"; progress: number }
  | { kind: "heist-bag"; progress: number }
  | { kind: "heist-hang"; progress: number }
  | { kind: "heist-lock" }
  | { kind: "arrest-scoop"; target: Ragdoll }
  | { kind: "arrest-carry"; target: Ragdoll }
  | { kind: "caught-carry"; officer: Ragdoll; supported: boolean; scooping: boolean }
  | { kind: "blindfold" }
  | { kind: "flag-captive"; at: readonly [number, number, number]; yaw: number }
  | { kind: "ceremony-flag" }
  | { kind: "ceremony-drum" }
  | { kind: "ceremony-trumpet" }
  | { kind: "ceremony-escort" };

/** What a player is asking for this tick; yaw/pitch are the camera's look angles. */
export type Input = { mx: number; mz: number; yaw: number; pitch: number; left: boolean; right: boolean; jump: boolean; sprint?: boolean; crouch?: boolean };
export type Grip = { joint: ImpulseJoint; body: RigidBody; aboveHip?: boolean; carried?: boolean };

/** Controller memory for one doll, kept on the host only. */
export type Pilot = {
  input: Input;
  facing: number;
  gait: number;
  speedScale?: number;
  /** Optional expressive pose override (used in Museum Heist for chin-thinking & arrest animations). */
  pose?: RagdollPose;
  /** Lightweight held items occupy a hand without a physics joint. */
  carrying?: Record<Side,boolean>;
  airTime: number;
  recovery: Recovery;
  ice: boolean;
  blocked: Record<Side, boolean>;
  grounded: boolean;
  floorVelocity?: {x:number;y:number;z:number};
  flying?: boolean;
  lastStrike?:number;
  lastJump: number;
  jumpHeld: boolean;
  climb?: Climb;
  grips: Record<Side, Grip | null>;
};

export const idleInput = (yaw = 0): Input => ({ mx: 0, mz: 0, yaw, pitch: -0.2, left: false, right: false, jump: false });

export function createPilot(yaw: number): Pilot {
  return { recovery: ready(), ice: false, blocked: { L: false, R: false }, input: idleInput(yaw), facing: yaw, gait: 0, airTime: 0, grounded: false, lastJump: -10, jumpHeld: false, grips: { L: null, R: null } };
}
