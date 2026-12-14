import { prepare, skills } from "./shots";
import { floor, ledge, bar, line, width, radius, edge, surface, clampPlayer } from "./pitch";
export { floor, ledge, bar, line, width, radius } from "./pitch";
export const kickoff = () => ({ x: 480, y: 158, vx: 0, vy: 0, element: -1, spin: 0, angle: 0, escape: 0 });
export const striker = (id: string, side: number) => ({
  id,
  side,
  score: 0,
  x: side === 1 ? 235 : 725,
  y: floor,
  vx: 0,
  vy: 0,
  cooldown: 0,
  swing: 0,
  contactX: 0,
  contactHeight: 0,
  landing: 0,
  power: false,
  charge: 0,
  force: 0,
  skill: side === 1 ? 0 : 1,
  hit: false,
  keys: 0,
  taps: 0,
});
export type Striker = ReturnType<typeof striker>;
export type Ball = ReturnType<typeof kickoff>;
const bound = (n: number, max: number) => Math.max(-max, Math.min(max, n));

export function move(p: Striker, dt: number) {
  p.vx += bound((((p.keys >> 1) & 1) - (p.keys & 1)) * 350 - p.vx, dt * 2800);
  const grounded = p.y === surface(p.x);
  p.landing = Math.max(0, p.landing - dt);
  if (grounded && p.taps & 4) p.vy = -760;
  const nextX = clampPlayer(p.x + p.vx * dt, p.y);
  if (nextX === p.x) p.vx = 0;
  p.x = nextX;
  const ground = surface(p.x);
  p.vy += dt * 1690;
  p.y = Math.min(ground, p.y + p.vy * dt);
  if (p.y === ground) {
    if (p.vy > 190) p.landing = 0.16;
    p.vy = 0;
  }
  if (ground === ledge && p.y < bar + 126) {
    p.y = bar + 126;
    p.vy = Math.max(0, p.vy);
  }
  prepare(p, dt);
  p.taps = 0;
}

function rebound(b: Ball, x: number, y: number, r: number, vx = 0, vy = 0) {
  const dx = b.x - x,
    dy = b.y - y,
    d = Math.hypot(dx, dy);
  if (d >= r + radius) return false;
  const nx = d ? dx / d : 0,
    ny = d ? dy / d : -1;
  b.x = x + nx * (r + radius);
  b.y = y + ny * (r + radius);
  const speed = (b.vx - vx) * nx + (b.vy - vy) * ny;
  if (speed >= 0) return false;
  b.vx = bound(b.vx - 1.78 * speed * nx, 1150);
  b.vy = bound(b.vy - 1.78 * speed * ny, 940);
  b.element = -1;
  b.spin *= -0.35;
  return speed < -110;
}

// The boots leave a wider gap than the heads. Guide the ball through that
// narrowing gap, then release its sideways momentum above the players.
function squeeze(b: Ball, players: Striker[]) {
  const [a, z] = players;
  if (!a || !z) return false;
  if (b.escape) {
    if (b.y <= Math.min(a.y, z.y) - 134 || b.vy >= 0) {
      b.vx = b.escape;
      b.escape = 0;
    }
    return false;
  }
  const left = a.x < z.x ? a : z;
  const right = left === a ? z : a;
  if (
    right.x - left.x > 108 ||
    b.x <= left.x ||
    b.x >= right.x ||
    b.y < floor - 64 ||
    left.y < floor - 20 ||
    right.y < floor - 20 ||
    b.vy < -400 ||
    b.element >= 0
  )
    return false;

  const pressure = Math.max(0, left.vx) + Math.max(0, -right.vx);
  const bias = left.vx + right.vx + b.vx * 0.35;
  const direction = Math.sign(bias) || (b.x < width / 2 ? 1 : -1);
  b.escape = direction * (170 + Math.min(130, Math.abs(bias) * 0.4));
  b.vy = -Math.min(940, 745 + pressure * 0.24 + Math.abs(b.vx) * 0.1);
  b.vx = 0;
  b.spin = direction * 10;
  left.vx = -170;
  right.vx = 170;
  return true;
}

export function advance(b: Ball, players: Striker[], dt: number) {
  let sound = "";
  if (squeeze(b, players)) sound = "bounce";
  if (b.element >= 0) b.vy += skills[b.element].gravity * dt;
  else {
    // Air drag and topspin bend shots back down. Backspin keeps a drive afloat.
    const drag = Math.exp(-0.14 * dt);
    b.vx *= drag;
    b.vy = b.vy * drag + dt * (1320 + b.spin * b.vx * 0.035);
    b.spin *= Math.exp(-1.1 * dt);
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.angle += (b.vx / 25 + b.spin) * dt;
  for (const p of players) {
    if (b.escape) break;
    if (rebound(b, p.x, p.y - 81, 34, p.vx, p.vy)) {
      b.vx = bound(b.vx + p.side * 110, 1100);
      sound = "head";
    }
    if (rebound(b, p.x, p.y - 27, 25, p.vx, p.vy)) {
      if (b.y > floor - 30) b.vy = Math.min(-225, b.vy);
      sound = "touch";
    }
  }
  // Round front of the crossbar and flat roof of each net.
  for (const x of [line, width - line]) {
    if (rebound(b, x, bar, 6)) sound = "post";
  }
  for (const x of [edge, width - edge]) {
    const side = x === edge ? 1 : -1;
    // A ball squeezed between a defender and the plinth escapes upwards.
    if (
      (b.x - x) * side <= radius + 2 &&
      b.y > ledge &&
      players.some((p) => Math.abs(p.x - x) < 64 && p.y > floor - 30)
    ) {
      b.vy = -700;
      b.vx = side * 145;
      b.element = -1;
    }
    if ((b.x - x) * side < 0 && b.y > ledge - radius && b.y < ledge) {
      b.y = ledge - radius;
      if (b.vy > 180) sound = "bounce";
      b.vy = -Math.max(295, Math.abs(b.vy) * 0.8);
      b.element = -1;
    }
    if (b.y >= ledge && (b.x - x) * side < radius) {
      b.x = x + side * radius;
      if (b.vx * side < 0) {
        b.vx *= -0.76;
        b.vy = Math.min(b.vy, -Math.min(370, Math.abs(b.vx) * 0.36));
        b.element = -1;
        b.spin *= 0.45;
        sound = "bounce";
      }
    } else if (b.y < ledge && rebound(b, x, ledge, 0)) sound = "bounce";
  }
  if (b.x < line || b.x > width - line) {
    if (b.y <= bar && b.y > bar - radius - 6) {
      b.y = bar - radius - 6;
      b.vy = -Math.max(240, Math.abs(b.vy) * 0.8);
      if (Math.abs(b.vx) < 110) b.vx = b.x < line ? 110 : -110;
    }
  }
  if (b.y > floor - radius) {
    b.y = floor - radius;
    if (b.vy > 180) sound = "bounce";
    b.vy = -Math.max(365, Math.abs(b.vy) * 0.82);
    b.element = -1;
    b.spin *= Math.exp(-6 * dt);
    b.vx *= 0.89;
    if (Math.abs(b.vx) < 4) b.vx = 0;
  }
  if (b.y < radius) {
    b.y = radius;
    b.element = -1;
    b.vy = Math.abs(b.vy) * 0.8;
  }
  if (b.x < radius || b.x > width - radius) {
    b.x = Math.max(radius, Math.min(width - radius, b.x));
    b.element = -1;
    b.vx *= -0.84;
    if (b.y < bar) b.vy = Math.min(-200, b.vy);
  }
  return sound;
}
