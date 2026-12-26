import { ready, type Recovery } from "./recovery";
import type { ImpulseJoint } from "@dimforge/rapier3d-compat";
import type { RigidBody } from "../physics";
import type { Side } from "./anatomy";

/** What a player is asking for this tick; yaw/pitch are the camera's look angles. */
export type Input = { mx: number; mz: number; yaw: number; pitch: number; left: boolean; right: boolean; jump: boolean; sprint?: boolean; crouch?: boolean };
export type Grip = { joint: ImpulseJoint; body: RigidBody; aboveHip?: boolean; carried?: boolean };

/** Controller memory for one doll, kept on the host only. */
export type Pilot = {
  input: Input;
  facing: number;
  gait: number;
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
  grips: Record<Side, Grip | null>;
};

export const idleInput = (yaw = 0): Input => ({ mx: 0, mz: 0, yaw, pitch: -0.2, left: false, right: false, jump: false });

export function createPilot(yaw: number): Pilot {
  return { recovery: ready(), ice: false, blocked: { L: false, R: false }, input: idleInput(yaw), facing: yaw, gait: 0, airTime: 0, grounded: false, lastJump: -10, jumpHeld: false, grips: { L: null, R: null } };
}
