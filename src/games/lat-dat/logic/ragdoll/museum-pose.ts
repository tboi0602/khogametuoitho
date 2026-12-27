import { GRAVITY } from "../physics";
import { add, clampLength, forward, qMul, qPitch, qRoll, qYaw, right, scale, sub, v3 } from "../math";
import { SIDE, TOTAL_MASS } from "./anatomy";
import { handPoint } from "./arms";
import type { Ragdoll } from "./body";
import { driveOrientation } from "./drive";
import type { Pilot } from "./pilot";
import { computeSitFrame } from "./sit-pose";

const POSE_ARM = { stiffness: 210, damping: 20, maxTorque: 34 };
const POSE_ELBOW = { stiffness: 260, damping: 22, maxTorque: 32 };
const POSE_TORSO = { stiffness: 420, damping: 38, maxTorque: 720 };
const POSE_HEAD = { stiffness: 360, damping: 30, maxTorque: 58 };
const POSE_LEG = { stiffness: 460, damping: 32, maxTorque: 240 };

/**
 * Expressive physics-driven ragdoll poses for Museum Heist:
 * - `admire`: Right hand folded straight UP under the chin (never crossing horizontally!)
 *   with head tilted UP admiring the painting!
 * - `arrest-scoop`: Brief hug/scoop grabbing the Thief before hoisting overhead.
 * - `arrest-carry`: Police walks freely with BOTH arms raised straight HIGH to the sky carrying the Thief overhead!
 * - `caught-carry`: Captured Thief lies completely still & helpless on top of Police's raised hands!
 */
export function applyMuseumPose(doll: Ragdoll, pilot: Pilot, dt: number, time: number) {
  const pose = pilot.pose;
  if (!pose) return;
  const chest = doll.part("chest");
  const pelvis = doll.part("pelvis");
  const head = doll.part("head");

  if (pose.kind === "admire") {
    const yaw = pilot.facing;
    const base = qYaw(yaw);

    // 1. Head tilted clearly UP looking at the masterpiece, with a subtle curious side-tilt!
    const thinkHead = qMul(base, qMul(qPitch(-0.38 + 0.05 * Math.sin(time * 1.5)), qRoll(0.08 * Math.sin(time * 1.05))));
    driveOrientation(head, thinkHead, POSE_HEAD, dt, chest);

    // 2. Right arm: keep shoulder aligned cleanly forward (minimal roll so the elbow hinge folds
    //    STRAIGHT UP toward the chin instead of sweeping sideways across the chest!).
    const upperR = qMul(base, qMul(qPitch(-0.88), qRoll(0.16)));
    const lowerR = qMul(upperR, qPitch(-1.95));
    driveOrientation(doll.part("upperArmR"), upperR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), lowerR, POSE_ELBOW, dt, doll.part("upperArmR"));

    // Gentle spring seats the right hand right beneath the chin!
    const chinTarget = add(
      head.translation(),
      add(scale(forward(yaw), 0.24), v3(0, -0.25 + 0.012 * Math.sin(time * 2.0), 0)),
    );
    const handR = handPoint(doll, "R");
    const relR = sub(doll.part("lowerArmR").velocityAtPoint(handR), chest.linvel());
    const pullR = clampLength(sub(scale(sub(chinTarget, handR), 360), scale(relR, 30)), 180);
    const impR = scale(pullR, dt);
    doll.part("lowerArmR").applyImpulseAtPoint(impR, handR, true);
    chest.applyImpulse(scale(impR, -1), true);

    // 3. Left arm: resting calmly near waist/side supporting posture cleanly.
    const upperL = qMul(base, qMul(qPitch(-0.28), qRoll(0.16)));
    const lowerL = qMul(upperL, qPitch(-0.92));
    driveOrientation(doll.part("upperArmL"), upperL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), lowerL, POSE_ELBOW, dt, doll.part("upperArmL"));
    return;
  }

  if (pose.kind === "sit") {
    // Smooth 3-phase sitting choreography (`down` -> `hold` -> `up`) matching Visitor NPCs 1:1 — ZERO teleporting!
    const frame = computeSitFrame(pose, time);
    pilot.facing = frame.yaw;
    const p = pelvis.translation();
    const accel = clampLength(sub(scale(sub(frame.pelvisPos, p), 140), scale(pelvis.linvel(), 20)), 36);
    for (const body of doll.bodies) {
      const m = body.mass();
      body.applyImpulse(v3(accel.x * m * dt, (accel.y - GRAVITY) * m * dt, accel.z * m * dt), true);
    }
    driveOrientation(pelvis, frame.pelvisRot, POSE_TORSO, dt);
    driveOrientation(chest, frame.chestRot, POSE_TORSO, dt);
    driveOrientation(head, frame.headRot, POSE_HEAD, dt, chest);

    driveOrientation(doll.part("thighL"), frame.thighRot, POSE_LEG, dt, pelvis);
    driveOrientation(doll.part("thighR"), frame.thighRot, POSE_LEG, dt, pelvis);
    driveOrientation(doll.part("shinL"), frame.shinRot, POSE_LEG, dt, doll.part("thighL"));
    driveOrientation(doll.part("shinR"), frame.shinRot, POSE_LEG, dt, doll.part("thighR"));

    driveOrientation(doll.part("upperArmL"), frame.upperArmL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), frame.lowerArmL, POSE_ELBOW, dt, doll.part("upperArmL"));
    driveOrientation(doll.part("upperArmR"), frame.upperArmR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), frame.lowerArmR, POSE_ELBOW, dt, doll.part("upperArmR"));
    return;
  }

  if (pose.kind === "dance") {
    // Energetic Disco Dance animation in the Dance Room!
    const yaw = pilot.facing;
    const beat = time * 7.6;
    const groove = Math.sin(beat);
    const bounce = Math.abs(Math.sin(beat));
    const base = qYaw(yaw + Math.sin(beat * 0.5) * 0.28);

    // Rhythmic disco torso sway, head bob, alternating arms pumping skyward & knee bounce!
    driveOrientation(chest, qMul(base, qMul(qPitch(-0.08 * bounce), qRoll(groove * 0.24))), POSE_TORSO, dt);
    driveOrientation(head, qMul(base, qMul(qPitch(0.16 * Math.sin(beat * 2)), qRoll(-groove * 0.18))), POSE_HEAD, dt, chest);

    const upL = -2.2 + groove * 0.72;
    const upR = -2.2 - groove * 0.72;
    const uL = qMul(base, qMul(qPitch(upL), qRoll(0.55 + groove * 0.25)));
    const uR = qMul(base, qMul(qPitch(upR), qRoll(-0.55 + groove * 0.25)));
    driveOrientation(doll.part("upperArmL"), uL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), qMul(uL, qPitch(-0.65 - 0.35 * bounce)), POSE_ELBOW, dt, doll.part("upperArmL"));
    driveOrientation(doll.part("upperArmR"), uR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), qMul(uR, qPitch(-0.65 - 0.35 * (1 - bounce))), POSE_ELBOW, dt, doll.part("upperArmR"));

    driveOrientation(doll.part("thighL"), qMul(base, qPitch(-0.35 * Math.max(0, groove))), POSE_LEG, dt, pelvis);
    driveOrientation(doll.part("thighR"), qMul(base, qPitch(-0.35 * Math.max(0, -groove))), POSE_LEG, dt, pelvis);
    return;
  }

  if (pose.kind === "uv-hold") {
    // Police raises right arm straight forward aiming the 3D UV Flashlight (left arm dangles naturally!).
    const yaw = pilot.input.yaw;
    const base = qYaw(yaw);
    const aimPitch = Math.max(-0.55, Math.min(0.45, pilot.input.pitch * 0.65));
    const uR = qMul(base, qMul(qPitch(-1.42 - aimPitch), qRoll(-0.08)));
    driveOrientation(doll.part("upperArmR"), uR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), qMul(uR, qPitch(-0.16)), POSE_ELBOW, dt, doll.part("upperArmR"));
    return;
  }

  if (pose.kind === "heist-photo") {
    // Stage 1: Framing camera with BOTH hands in front of face to snap a reference photo of the painting!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    const snap = pose.progress > 0.55 && pose.progress < 0.78 ? -0.1 : 0;
    driveOrientation(head, qMul(base, qMul(qPitch(-0.2 + snap), qRoll(0.08))), POSE_HEAD, dt, chest);
    for (const side of ["L", "R"] as const) {
      const upper = doll.part(side === "L" ? "upperArmL" : "upperArmR");
      const lower = doll.part(side === "L" ? "lowerArmL" : "lowerArmR");
      const uRot = qMul(base, qMul(qPitch(-1.28), qRoll(-SIDE[side] * 0.38)));
      const lRot = qMul(uRot, qMul(qPitch(-1.15), qRoll(-SIDE[side] * 0.25)));
      driveOrientation(upper, uRot, POSE_ARM, dt, chest);
      driveOrientation(lower, lRot, POSE_ELBOW, dt, upper);
    }
    return;
  }

  if (pose.kind === "heist-draw") {
    // Stage 2: Holding mini palette in left hand while briskly painting brushstrokes with right hand!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    driveOrientation(head, qMul(base, qPitch(0.18 + 0.06 * Math.sin(time * 4.5))), POSE_HEAD, dt, chest);
    const uL = qMul(base, qMul(qPitch(-0.92), qRoll(-0.26)));
    driveOrientation(doll.part("upperArmL"), uL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), qMul(uL, qPitch(-0.82)), POSE_ELBOW, dt, doll.part("upperArmL"));

    const stroke = Math.sin(time * 9.5);
    const sweep = Math.cos(time * 5.2);
    const uR = qMul(base, qMul(qPitch(-1.22 + stroke * 0.24), qRoll(0.26 + sweep * 0.22)));
    driveOrientation(doll.part("upperArmR"), uR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), qMul(uR, qPitch(-0.95 + stroke * 0.28)), POSE_ELBOW, dt, doll.part("upperArmR"));
    return;
  }

  if (pose.kind === "heist-takeoff" || pose.kind === "heist-hang") {
    // Stage 3 (`heist-takeoff`): Reach HIGH onto the frame and pull the original painting DOWN!
    // Stage 4 (`heist-hang`): Lift the forged painting UP from chest and press it onto the frame!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    const t = Math.max(0, Math.min(1, pose.progress));
    const lift = pose.kind === "heist-takeoff" ? 1 - t : t; // 1 = high on wall, 0 = down at chest
    const armPitch = -1.05 - lift * 1.45; // sweeps cleanly between -2.5 (high reach) & -1.05 (chest)!
    const elbowPitch = -0.25 - (1 - lift) * 0.55;
    driveOrientation(head, qMul(base, qPitch(-0.12 - lift * 0.26)), POSE_HEAD, dt, chest);
    for (const side of ["L", "R"] as const) {
      const upper = doll.part(side === "L" ? "upperArmL" : "upperArmR");
      const lower = doll.part(side === "L" ? "lowerArmL" : "lowerArmR");
      const uRot = qMul(base, qMul(qPitch(armPitch), qRoll(-SIDE[side] * 0.14)));
      driveOrientation(upper, uRot, POSE_ARM, dt, chest);
      driveOrientation(lower, qMul(uRot, qPitch(elbowPitch)), POSE_ELBOW, dt, upper);
    }
    return;
  }

  if (pose.kind === "heist-bag") {
    // Stage 3b (`heist-bag`): Tuck the removed real painting smoothly down into the Thief's side loot bag!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    const t = Math.max(0, Math.min(1, pose.progress));
    const dip = Math.sin(t * Math.PI);
    driveOrientation(head, qMul(base, qMul(qPitch(0.26 * dip), qRoll(-0.18 * dip))), POSE_HEAD, dt, chest);
    const uL = qMul(base, qMul(qPitch(-0.85 + 0.35 * dip), qRoll(-0.28)));
    driveOrientation(doll.part("upperArmL"), uL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), qMul(uL, qPitch(-0.78)), POSE_ELBOW, dt, doll.part("upperArmL"));
    const uR = qMul(base, qMul(qPitch(-0.62 + 0.52 * dip), qRoll(-0.34 - 0.16 * dip)));
    driveOrientation(doll.part("upperArmR"), uR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), qMul(uR, qPitch(-0.92 + 0.25 * dip)), POSE_ELBOW, dt, doll.part("upperArmR"));
    return;
  }

  if (pose.kind === "heist-lock") {
    // Tense 2-hand laser/glass-case security disarming pose over an artifact pedestal!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    const wiggle = Math.sin(time * 8.5) * 0.14;
    driveOrientation(chest, qMul(base, qPitch(0.24)), POSE_TORSO, dt);
    driveOrientation(head, qMul(base, qMul(qPitch(0.32), qRoll(wiggle * 0.4))), POSE_HEAD, dt, chest);
    const uL = qMul(base, qMul(qPitch(-1.18 + wiggle), qRoll(-0.22)));
    const uR = qMul(base, qMul(qPitch(-1.18 - wiggle), qRoll(0.22)));
    driveOrientation(doll.part("upperArmL"), uL, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmL"), qMul(uL, qPitch(-0.72)), POSE_ELBOW, dt, doll.part("upperArmL"));
    driveOrientation(doll.part("upperArmR"), uR, POSE_ARM, dt, chest);
    driveOrientation(doll.part("lowerArmR"), qMul(uR, qPitch(-0.72)), POSE_ELBOW, dt, doll.part("upperArmR"));
    return;
  }

  if (pose.kind === "arrest-scoop") {
    // Brief initial hug/scoop grabbing the Thief before hoisting them overhead!
    const tp = pose.target.part("pelvis").translation();
    const p = pelvis.translation();
    const yaw = Math.atan2(tp.x - p.x, tp.z - p.z);
    pilot.facing = yaw;
    const base = qYaw(yaw);
    driveOrientation(head, qMul(base, qPitch(-0.15)), POSE_HEAD, dt, chest);
    for (const side of ["L", "R"] as const) {
      const upper = doll.part(side === "L" ? "upperArmL" : "upperArmR");
      const lower = doll.part(side === "L" ? "lowerArmL" : "lowerArmR");
      const uRot = qMul(base, qMul(qPitch(-1.45), qRoll(-SIDE[side] * 0.28)));
      const lRot = qMul(uRot, qPitch(-0.75));
      driveOrientation(upper, uRot, POSE_ARM, dt, chest);
      driveOrientation(lower, lRot, POSE_ELBOW, dt, upper);

      const hand = handPoint(doll, side);
      const rel = sub(lower.velocityAtPoint(hand), chest.linvel());
      const f = clampLength(sub(scale(sub(tp, hand), 480), scale(rel, 36)), 260);
      const imp = scale(f, dt);
      lower.applyImpulseAtPoint(imp, hand, true);
      chest.applyImpulse(scale(imp, -0.5), true);
    }
    return;
  }

  if (pose.kind === "arrest-carry") {
    // Police walks freely carrying the captured Thief OVERHEAD with BOTH ARMS RAISED STRAIGHT TO THE SKY!
    const yaw = pilot.facing;
    const base = qYaw(yaw);
    driveOrientation(head, qMul(base, qPitch(-0.32)), POSE_HEAD, dt, chest);

    for (const side of ["L", "R"] as const) {
      const upper = doll.part(side === "L" ? "upperArmL" : "upperArmR");
      const lower = doll.part(side === "L" ? "lowerArmL" : "lowerArmR");
      const uRot = qMul(base, qMul(qPitch(-3.04), qRoll(SIDE[side] * 0.14)));
      driveOrientation(upper, uRot, { stiffness: 300, damping: 24, maxTorque: 48 }, dt, chest);
      driveOrientation(lower, uRot, { stiffness: 360, damping: 26, maxTorque: 44 }, dt, upper);

      // Hold both hands firmly sky-high supporting the captured Thief above the Police's head!
      const hand = handPoint(doll, side);
      const supportPt = add(
        chest.translation(),
        add(scale(right(yaw), -SIDE[side] * 0.34), v3(0, 1.24, 0)),
      );
      const rel = sub(lower.velocityAtPoint(hand), chest.linvel());
      const f = clampLength(sub(scale(sub(supportPt, hand), 420), scale(rel, 32)), 260);
      const imp = scale(f, dt);
      lower.applyImpulseAtPoint(imp, hand, true);
      chest.applyImpulse(scale(imp, -0.35), true);
    }
    return;
  }

  if (pose.kind === "caught-carry") {
    // Captured Thief held horizontally / lying still & helpless right on top of Police's raised hands!
    // Cannot escape on their own — only a teammate ramming the Police drops them free!
    const copHead = pose.officer.part("head").translation();
    const copChest = pose.officer.part("chest");
    const copForward = forward(pilot.facing);
    const carryPos = pose.scooping
      ? add(copChest.translation(), add(scale(copForward, 0.55), v3(0, 0.35, 0)))
      : add(copHead, v3(0, 0.68, 0));

    // Counteract gravity cleanly across all Thief bodies so carrying feels light and zero-jitter!
    for (const body of doll.bodies) {
      body.applyImpulse(v3(0, -GRAVITY * body.mass() * dt, 0), true);
    }
    const p = pelvis.translation();
    const relV = sub(pelvis.linvel(), copChest.linvel());
    const holdForce = clampLength(sub(scale(sub(carryPos, p), 720), scale(relV, 58)), TOTAL_MASS * 48);
    pelvis.applyImpulse(scale(holdForce, dt), true);

    // Pose Thief lying peacefully/still sideways across the Police's raised hands!
    const yaw = pilot.facing;
    const flatBase = qMul(qYaw(yaw + Math.PI / 2), qPitch(Math.PI / 2));
    driveOrientation(pelvis, flatBase, POSE_TORSO, dt);
    driveOrientation(chest, flatBase, POSE_TORSO, dt);
    driveOrientation(head, flatBase, POSE_HEAD, dt, chest);

    // Arms & legs tucked still (lying motionless overhead as requested!)
    for (const side of ["L", "R"] as const) {
      const upper = doll.part(side === "L" ? "upperArmL" : "upperArmR");
      const lower = doll.part(side === "L" ? "lowerArmL" : "lowerArmR");
      const uRot = qMul(flatBase, qRoll(SIDE[side] * 0.22));
      driveOrientation(upper, uRot, POSE_ARM, dt, chest);
      driveOrientation(lower, qMul(uRot, qPitch(-0.35)), POSE_ELBOW, dt, upper);
    }
    driveOrientation(doll.part("thighL"), flatBase, POSE_LEG, dt, pelvis);
    driveOrientation(doll.part("thighR"), flatBase, POSE_LEG, dt, pelvis);
    driveOrientation(doll.part("shinL"), flatBase, POSE_LEG, dt, doll.part("thighL"));
    driveOrientation(doll.part("shinR"), flatBase, POSE_LEG, dt, doll.part("thighR"));
  }
}
