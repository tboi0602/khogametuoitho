import { lodge, type Point } from "./forest";

/** Daytime deer cannot enter the cabin. Keep their head/neck outside too,
 * including when they turn or lower their head without moving. */
export function keepDeerOutsideCabin(p: Point, yaw: number) {
  const headX = 1.32 * Math.sin(yaw), headZ = -1.32 * Math.cos(yaw);
  // Include timber thickness and animated ears, not just the torso collider.
  const left = lodge.x - 3.73 - Math.max(0.6, headX + 0.5);
  const right = lodge.x + 3.73 + Math.max(0.6, -headX + 0.5);
  const front = lodge.z - 3.13 - Math.max(0.6, headZ + 0.5);
  const back = lodge.z + 3.13 + Math.max(0.6, -headZ + 0.5);
  if (p.x <= left || p.x >= right || p.z <= front || p.z >= back) return;
  const gaps = [p.x - left, right - p.x, p.z - front, back - p.z];
  const edge = gaps.indexOf(Math.min(...gaps));
  if (edge === 0) p.x = left;
  else if (edge === 1) p.x = right;
  else if (edge === 2) p.z = front;
  else p.z = back;
}
