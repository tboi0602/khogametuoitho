import type { Fighter } from "./model";
import { fighterFootOffset, platformEdgeAllowance } from "./arena";
import type { Platform } from "./arenas";

export type Point = { x: number; y: number; px: number; py: number };
export const rig = { head: 0, chest: 1, hips: 2, rearElbow: 3, rearHand: 4, elbow: 5, hand: 6, rearKnee: 7, rearFoot: 8, knee: 9, foot: 10 };
const rest = [[1, -38], [0, -20], [0, 1], [-8, -8], [-12, 5], [13, -17], [25, -11], [-8, 13], [-13, 26], [9, 13], [14, 26]];
export const joints = [[0, 1], [1, 2], [1, 3], [3, 4], [1, 5], [5, 6], [2, 7], [7, 8], [2, 9], [9, 10]];
const constraints = joints.map(([a, b]) => ({ a, b, length: Math.hypot(rest[a][0] - rest[b][0], rest[a][1] - rest[b][1]) }));
const inverseMass = [0.48, 0.32, 0.23, 0.72, 1, 0.72, 1, 0.62, 0.92, 0.62, 0.92];
const radii = [13, 7, 7, 5, 5, 5, 5, 5, 5, 5, 5];
const hinges = [[1, 3, 4], [1, 5, 6], [2, 7, 8], [2, 9, 10]];

function limitFlex(a: Point, b: Point, c: Point) {
  const reach = Math.hypot(c.x - a.x, c.y - a.y) || 1;
  const minimumReach = 9;
  if (reach >= minimumReach) return;
  const correction = (minimumReach - reach) * 0.45 / reach;
  const dx = (c.x - a.x) * correction;
  const dy = (c.y - a.y) * correction;
  c.x += dx;
  c.y += dy;
  b.x -= dx * 0.18;
  b.y -= dy * 0.18;
}

export function makeBody(x: number, y: number): Point[] {
  return rest.map(([dx, dy]) => ({ x: x + dx, y: y + dy, px: x + dx, py: y + dy }));
}

export function joltBody(points: Point[], dx: number, dy: number, strength: number) {
  points.forEach((point, index) => {
    const lift = index < 3 ? 1.2 : 0.85;
    point.px -= dx * strength * lift;
    point.py -= (dy - 0.42) * strength * lift + (index % 2 ? strength * 0.28 : -strength * 0.15);
  });
}

export function stepBody(fighter: Fighter, platforms: readonly Platform[]) {
  const { points, x, y, vx, vy, facing, grounded, swing } = fighter;
  const speed = Math.min(1, Math.abs(vx) / 240);
  const lean = fighter.lean;
  const gait = Math.sin(fighter.stride) * speed;
  const lift = speed * 10;
  const air = grounded ? 0 : Math.min(1, Math.abs(vy) / 360) * 9;
  const braced = fighter.input.brace && grounded;
  // The body owns one-way platform contact. A limb must not pin the rig to
  // a platform that the body passed underneath or has already walked off.
  const support = grounded ? platforms.find(platform =>
    Math.abs(y + fighterFootOffset - platform.y) < 0.5 &&
    x >= platform.x - platformEdgeAllowance && x <= platform.x + platform.w + platformEdgeAllowance,
  ) : undefined;
  const control = fighter.stagger ? 0.045 : fighter.stun ? 0.085 : braced ? 0.33 : 0.19;
  const aimX = Math.cos(fighter.grip.angle);
  const aimY = Math.sin(fighter.grip.angle);
  const pull = fighter.windup ? Math.sin((1 - fighter.windup.time / fighter.windup.total) * Math.PI / 2) : 0;
  const extension = swing ? 32 + Math.sin(Math.min(1, swing / 0.33) * Math.PI) * 6 : Math.max(-16, (fighter.weapon ? 25 : 27) - pull * 38);
  const handX = aimX * extension;
  const handY = aimY * extension;
  const targets = [
    [0, -39 + Math.abs(gait) * 3],
    [0, -20 + Math.abs(gait) * 2],
    [0, 1],
    [-facing * (10 + gait * 10), -10], [-facing * (14 + gait * 15), 2 - air * 0.4],
    [handX * 0.52 - aimY * 7, -20 + handY * 0.52 + aimX * 7 + pull * 8],
    [handX, -20 + handY - pull * 12],
    [-8 - gait * 10, 12 - air * 0.66], [-12 - gait * 19, 23 - Math.max(gait, 0) * lift - air * 0.75],
    [9 + gait * 10, 12 - air], [13 + gait * 19, 23 - Math.max(-gait, 0) * lift - air],
  ];

  if (Math.hypot(points[rig.hips].x - x, points[rig.hips].y - y) > 125) {
    points.splice(0, points.length, ...makeBody(x, y));
  }
  const cosine = Math.cos(lean);
  const sine = Math.sin(lean);
  points.forEach((point, index) => {
    const [tx, ty] = targets[index];
    const nextX = point.x + (point.x - point.px) * 0.86;
    const nextY = point.y + (point.y - point.py) * 0.86 + inverseMass[index] * 0.38;
    point.px = point.x;
    point.py = point.y;
    const anchor = index === rig.hips ? 0.49 : control;
    const standingLeg = grounded && index >= rig.rearKnee && !fighter.stagger;
    const rx = standingLeg ? tx : tx * cosine - ty * sine;
    const ry = standingLeg ? ty : tx * sine + ty * cosine;
    const crouch = braced ? (index < rig.hips ? 9 : index === rig.hips ? 4 : 0) : 0;
    point.x = nextX + (x + rx - nextX) * anchor;
    point.y = nextY + (y + ry + crouch - nextY) * anchor;
  });
  for (let pass = 0; pass < 6; pass++) {
    for (const { a, b, length } of constraints) {
      const left = points[a];
      const right = points[b];
      const dx = right.x - left.x;
      const dy = right.y - left.y;
      const distance = Math.hypot(dx, dy) || 1;
      const amount = (distance - length) / distance * 0.86 / (inverseMass[a] + inverseMass[b]);
      left.x += dx * amount * inverseMass[a];
      left.y += dy * amount * inverseMass[a];
      right.x -= dx * amount * inverseMass[b];
      right.y -= dy * amount * inverseMass[b];
    }
    for (const [a, b, c] of hinges) limitFlex(points[a], points[b], points[c]);
    if (support) points.forEach((point, index) => {
      if (point.x >= support.x && point.x <= support.x + support.w) {
        point.y = Math.min(point.y, support.y - radii[index]);
      }
    });
  }
  if (support) points.forEach((point, index) => {
    const surface = support.y - radii[index];
    if (point.x < support.x || point.x > support.x + support.w || point.y < surface) return;
    point.py = surface;
    point.px += (point.x - point.px) * (braced ? 0.81 : 0.42);
  });
}
