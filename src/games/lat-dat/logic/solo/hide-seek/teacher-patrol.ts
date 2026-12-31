import { wrapAngle } from "../../math";

export type TeacherPatrolState = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Cumulative wheel spin angle (radians) synced to distance ridden. */
  wheel: number;
  /** Current forward cycling speed (m/s). */
  speed: number;
  /** Visual roll lean into turns (radians). */
  lean: number;
  /** Progress along the closed waypoint polyline (metres). */
  distance: number;
};

/**
 * Wide, obstacle-free paved loop around the entire THCS Nguyễn Thái Bình schoolyard:
 * Hội Đồng & Thư viện xanh -> assembly square (in front of Đội Nghi Lễ & Cột Cờ)
 * -> East avenue past Cổng trường -> North avenue beside Bãi cỏ -> Dãy trái classrooms -> loop!
 * Every segment stays >= 2.2m clear of all trees, benches, planters, lawns, and Đội Nghi Lễ.
 */
export const TEACHER_LOOP: readonly (readonly [number, number])[] = [
  [-11.5, 5.2],
  [13.2, 5.2],
  [13.2, -26.2],
  [13.2, -37.2],
  [0.0, -37.2],
  [-11.5, -37.2],
  [-11.5, -18.0],
];

const CRUISE_SPEED = 3.35;
const WHEEL_RADIUS = 0.31 * 1.115;

type Segment = { ax: number; az: number; bx: number; bz: number; len: number; start: number };

const segments: Segment[] = (() => {
  const out: Segment[] = [];
  let acc = 0;
  for (let i = 0; i < TEACHER_LOOP.length; i++) {
    const [ax, az] = TEACHER_LOOP[i];
    const [bx, bz] = TEACHER_LOOP[(i + 1) % TEACHER_LOOP.length];
    const len = Math.hypot(bx - ax, bz - az);
    out.push({ ax, az, bx, bz, len, start: acc });
    acc += len;
  }
  return out;
})();

const TOTAL_LENGTH = segments.reduce((sum, s) => sum + s.len, 0);

function sampleLoop(distance: number): { x: number; z: number } {
  const d = ((distance % TOTAL_LENGTH) + TOTAL_LENGTH) % TOTAL_LENGTH;
  for (const s of segments) {
    if (d <= s.start + s.len) {
      const t = (d - s.start) / s.len;
      return { x: s.ax + (s.bx - s.ax) * t, z: s.az + (s.bz - s.az) * t };
    }
  }
  return { x: TEACHER_LOOP[0][0], z: TEACHER_LOOP[0][1] };
}

/**
 * Samples a softly corner-rounded point on the closed courtyard loop by averaging slightly behind
 * and ahead along the polyline so turns at every corner look natural and smooth like a real bicycle.
 */
function smoothSample(distance: number) {
  const a = sampleLoop(distance - 1.6);
  const b = sampleLoop(distance);
  const c = sampleLoop(distance + 1.6);
  return {
    x: a.x * 0.25 + b.x * 0.5 + c.x * 0.25,
    z: a.z * 0.25 + b.z * 0.5 + c.z * 0.25,
  };
}

export function createTeacherPatrol(): TeacherPatrolState {
  const start = smoothSample(0);
  const ahead = smoothSample(0.6);
  return {
    x: start.x,
    y: 0,
    z: start.z,
    yaw: Math.atan2(ahead.x - start.x, ahead.z - start.z),
    wheel: 0,
    speed: CRUISE_SPEED,
    lean: 0,
    distance: 0,
  };
}

/**
 * Advances Cô Giáo's bicycle gently along the campus courtyard loop, slowing smoothly if a player
 * steps directly in front of her front wheel so she never launches players violently.
 */
export function stepTeacherPatrol(
  t: TeacherPatrolState,
  obstacles: readonly { x: number; y: number; z: number }[],
  dt: number,
) {
  const fx = Math.sin(t.yaw),
    fz = Math.cos(t.yaw);
  let blocked = false;
  for (const o of obstacles) {
    if (o.y > 1.8) continue;
    const dx = o.x - t.x,
      dz = o.z - t.z;
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    if (along > 0.35 && along < 2.35 && across < 0.85) {
      blocked = true;
      break;
    }
  }

  const targetSpeed = blocked ? 0.25 : CRUISE_SPEED;
  t.speed += (targetSpeed - t.speed) * Math.min(1, dt * 5.5);
  const step = t.speed * dt;
  t.distance = (t.distance + step) % TOTAL_LENGTH;

  const pos = smoothSample(t.distance);
  const ahead = smoothSample(t.distance + 0.75);
  const targetYaw = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);
  const yawDiff = wrapAngle(targetYaw - t.yaw);
  const turnRate = dt > 1e-4 ? yawDiff / dt : 0;

  t.x = pos.x;
  t.y = 0;
  t.z = pos.z;
  t.yaw = wrapAngle(t.yaw + yawDiff * Math.min(1, dt * 8));
  t.wheel = (t.wheel + step / WHEEL_RADIUS) % (Math.PI * 200);
  const targetLean = Math.max(-0.22, Math.min(0.22, -turnRate * 0.08 * (t.speed / CRUISE_SPEED)));
  t.lean += (targetLean - t.lean) * Math.min(1, dt * 6);
}
