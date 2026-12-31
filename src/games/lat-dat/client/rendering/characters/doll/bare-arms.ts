import * as T from "three";
import type { BodyBuild } from "../../../../logic/look";
import { BIND_JOINTS, BIND_PARTS, HAND_LOCAL, JOINTS, PART_INDEX, PARTS, SIDE, TORSO_SCALE, type Side } from "../../../../logic/ragdoll/anatomy";
import { bareSurface, ROOT_Y, SIDES } from "./bare-surface";
import { bodyProfile } from "./body-shape";
import type { DollMesh } from "./doll-mesh";
import { ARM_GIRTH, HEAD_CENTER, HEAD_R, STRAW_BRIM } from "./proportions";

const shoulderSteps = 9, elbowSteps = 8;
const lowerLength = JOINTS.find(([name]) => name === "lowerArmL")![2][1] - PARTS[PART_INDEX.lowerArmL].at[1] - HAND_LOCAL[1];
const shoulder = BIND_JOINTS.find(([name]) => name === "upperArmL")![2];
const chestY = BIND_JOINTS.find(([name]) => name === "chest")![2][1];
const shoulderY = chestY + (shoulder[1] - chestY) * TORSO_SCALE;
const rootY = chestY + (ROOT_Y - chestY) * TORSO_SCALE;
const circle = Array.from({ length: SIDES }, (_, i) => {
  const angle = Math.PI * 2 * i / SIDES;
  return [Math.cos(angle), Math.sin(angle)];
});
// Distance back from the physical grip point, radius, and normal tilt.
const hand = [
  [0.242, 0.066, 0.03], [0.186, 0.065, -0.06], [0.142, 0.073, -0.14],
  [0.106, 0.078, 0], [0.070, 0.075, 0.16], [0.044, 0.066, 0.48],
  [0.022, 0.051, 0.78], [0.01, 0.035, 1.06], [0.003, 0.019, 1.31],
];

/** A continuous sweep from the chest to the physical grip, in chest bind
 * space. Transport each cross section along the curve so overhead reaches
 * never interpolate between two bones rotating in opposite directions. */
export function bareArms(mesh: DollMesh, bones: T.Bone[], build: BodyBuild = "male") {
  const prof = bodyProfile(build);
  const armScale = prof.armRadius;
  const shoulderX = shoulder[0] * prof.shoulderScale;
  const [chestScale] = prof.torsoScale(ROOT_Y);
  const radius = 0.093 * ARM_GIRTH * armScale;
  const wristRadius = 0.071 * armScale;

  const surface = bareSurface(mesh, build);
  const count = 2 + shoulderSteps + 1 + elbowSteps + hand.length;
  const offsets = { L: surface.arm("L", count), R: surface.arm("R", count) };
  const { geometry, position, normal, upload } = surface.finish();
  const up = new T.Vector3(), across = new T.Vector3(), tangent = new T.Vector3();
  const center = new T.Vector3(), direction = new T.Vector3(), radial = new T.Vector3();
  const corner = new T.Vector3(), elbow = new T.Vector3(), tip = new T.Vector3();
  const outward = new T.Vector3(), upper = new T.Vector3(), lower = new T.Vector3();
  const incline = new T.Vector3(), start = new T.Vector3();
  const bendAxis = new T.Vector3(), bisector = new T.Vector3(), arcCenter = new T.Vector3();
  const q = new T.Quaternion();
  const brim = new T.Vector3(), hatUp = new T.Vector3(), cross = new T.Vector3();
  const head = bones[PART_INDEX.head];
  const headY = BIND_JOINTS.find(([name]) => name === "head")![2][1];
  const headCenter = new T.Vector3(...HEAD_CENTER);
  headCenter.y += BIND_PARTS[PART_INDEX.head].at[1] - headY;
  const hatRadius = HEAD_R * head.scale.x * STRAW_BRIM.radius + radius + 0.022;
  let next = 0;

  function setVertex(idx: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    // Convert from metric chest-relative space back into unstretched chest bind space
    // because chest's boneInverse applies TORSO_SCALE vertically.
    position.setXYZ(idx, x, chestY + (y - chestY) / TORSO_SCALE, z);
    const len = Math.hypot(nx, ny * TORSO_SCALE, nz) || 1;
    normal.setXYZ(idx, nx / len, (ny * TORSO_SCALE) / len, nz / len);
  }

  function ring(width: number, tilt = 0) {
    q.setFromUnitVectors(tangent, direction);
    up.applyQuaternion(q);
    across.applyQuaternion(q);
    tangent.copy(direction);
    const c = Math.cos(tilt), s = Math.sin(tilt);
    for (const [a, b] of circle) {
      radial.copy(up).multiplyScalar(a).addScaledVector(across, b);
      const px = center.x + width * radial.x, py = center.y + width * radial.y, pz = center.z + width * radial.z;
      radial.multiplyScalar(c).addScaledVector(direction, s);
      setVertex(next++, px, py, pz, radial.x, radial.y, radial.z);
    }
  }

  // Rational quadratic arcs are tangent to both adjoining segments. With
  // a bend radius larger than the tube, the inner surface stays in order.
  function arc(pivot: T.Vector3, from: T.Vector3, to: T.Vector3, length: number, steps: number, endRadius: number) {
    const weight = Math.sqrt(Math.max(0.001, (1 + from.dot(to)) / 2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      const scale = length / (u * u + 2 * weight * u * t + t * t);
      center.copy(pivot).addScaledVector(from, -u * u * scale).addScaledVector(to, t * t * scale);
      direction.copy(from).multiplyScalar(u * (u * weight + t)).addScaledVector(to, t * (u + t * weight)).normalize();
      ring(T.MathUtils.lerp(radius, endRadius, t));
    }
  }

  // In a deep pull-up the hand can nearly touch the shoulder. A fillet
  // through the original tangency points would have a radius smaller than
  // the arm itself. Spread the two ends around their midpoint instead.
  function bendElbow(span: number, half: number) {
    const minimum = radius + 0.018;
    if (span >= minimum * Math.tan(half)) {
      center.copy(elbow).addScaledVector(upper, -span);
      direction.copy(upper);
      ring(radius);
      arc(elbow, upper, lower, span, elbowSteps, wristRadius);
      return;
    }
    bendAxis.subVectors(lower, upper).normalize();
    bisector.addVectors(lower, upper);
    if (bisector.lengthSq() < 1e-8) bisector.copy(up);
    bisector.normalize();
    arcCenter.copy(elbow).addScaledVector(bendAxis, span * Math.sin(half) + minimum * Math.cos(half));
    for (let i = 0; i <= elbowSteps; i++) {
      const t = i / elbowSteps, a = (2 * t - 1) * half;
      const s = Math.sin(a), c = Math.cos(a);
      center.copy(arcCenter).addScaledVector(bisector, minimum * s).addScaledVector(bendAxis, -minimum * c);
      direction.copy(bisector).multiplyScalar(c).addScaledVector(bendAxis, s);
      ring(T.MathUtils.lerp(radius, wristRadius, t));
    }
  }

  // Guide the elbow outside the tilted brim where the forearm crosses it.
  // Solve from the fingertip backwards so the grip stays pinned.
  function clearBrim(sign: number) {
    const bottom = cross.subVectors(elbow, brim).dot(hatUp);
    const top = cross.subVectors(tip, brim).dot(hatUp);
    if (top <= -0.12 || bottom >= 0.12) return;
    const fraction = T.MathUtils.clamp(-bottom / Math.max(0.01, top - bottom), 0, 1);
    cross.lerpVectors(elbow, tip, fraction).sub(brim);
    const depth = cross.z * hatUp.y - cross.y * hatUp.z;
    const outside = Math.sqrt(Math.max(0, hatRadius * hatRadius - depth * depth));
    const gap = outside - sign * cross.x;
    const weight = T.MathUtils.smoothstep(top, -0.12, 0.09) * (1 - T.MathUtils.smoothstep(bottom, -0.08, 0.12));
    if (gap > 0) elbow.x += sign * weight * Math.min(0.435, gap / Math.max(0.44, 1 - fraction));
  }

  function arm(side: Side, straw: boolean) {
    next = offsets[side];
    const sign = SIDE[side];
    const bicep = bones[PART_INDEX[`upperArm${side}`]], forearm = bones[PART_INDEX[`lowerArm${side}`]];
    elbow.set(sign * shoulderX, shoulderY, 0).add(direction.copy(forearm.position).applyQuaternion(bicep.quaternion));
    tip.set(0, -lowerLength, 0).applyQuaternion(forearm.quaternion).applyQuaternion(bicep.quaternion).add(elbow);
    // Curve around the cheek on a vertical reach, retaining the exact grip.
    const raised = T.MathUtils.smoothstep(elbow.y, shoulderY - 0.02, shoulderY + 0.32) * (1 - T.MathUtils.smoothstep(Math.abs(elbow.z), 0.08, 0.42));
    elbow.x = sign * Math.max(sign * elbow.x, 0.33 * prof.shoulderScale + raised * 0.125);
    if (straw) clearBrim(sign);
    // Softer deltoid corner (sits naturally close to the torso instead of jutting like a coat hanger).
    corner.set(sign * (0.342 * prof.shoulderScale + raised * 0.036), rootY, 0);
    outward.set(sign, 0, 0);
    // Let the base lean with the arm. Its inner edge must still clear the
    // chest even as the elbow swings from the hip to above the head.
    incline.subVectors(elbow, corner).normalize();
    start.set(sign * 0.258 * chestScale, rootY, 0).addScaledVector(incline, 0.009);
    corner.addScaledVector(incline, 0.044);
    upper.subVectors(elbow, corner).normalize();
    lower.subVectors(tip, elbow).normalize();

    up.set(0, 1, 0);
    across.set(0, 0, 1);
    tangent.copy(outward);
    direction.copy(outward).addScaledVector(incline, 0.14).normalize();
    center.set(sign * 0.238 * chestScale, rootY, 0).addScaledVector(incline, 0.003);
    ring(0.088 * armScale, 0.64);
    outward.subVectors(corner, start).normalize();
    direction.copy(outward);
    center.copy(start);
    ring(radius, 0.2);
    arc(corner, outward, upper, corner.distanceTo(start), shoulderSteps, radius);

    const half = Math.acos(T.MathUtils.clamp(upper.dot(lower), -1, 1)) / 2;
    const length = elbow.distanceTo(tip);
    const span = Math.min(0.18, Math.max(0.05, 0.14 * Math.tan(half)), 0.44 * corner.distanceTo(elbow), 0.45 * length);
    bendElbow(span, half);
    // If the corrected elbow is close to the grip, the wrist must still
    // start after the elbow arc, in the same order as on a straight arm.
    const fit = Math.min(1, 0.9 * (length - span) / hand[0][0]);
    for (const [back, width, tilt] of hand) {
      center.copy(tip).addScaledVector(lower, -back * fit);
      ring(width * armScale, tilt);
    }
    setVertex(next, tip.x, tip.y, tip.z, lower.x, lower.y, lower.z);
  }
  return {
    geometry,
    update(straw = false) {
      if (straw) {
        hatUp.set(0, Math.cos(STRAW_BRIM.pitch), Math.sin(STRAW_BRIM.pitch)).applyQuaternion(head.quaternion);
        brim.copy(headCenter)
          .multiplyScalar(head.scale.x).applyQuaternion(head.quaternion).add(head.position)
          .addScaledVector(hatUp, HEAD_R * head.scale.x * STRAW_BRIM.height);
        brim.y += chestY;
      }
      arm("L", straw);
      arm("R", straw);
      upload();
    },
  };
}
