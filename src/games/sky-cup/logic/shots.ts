import { floor, ledge, bar, line, width } from "./pitch";
import type { Ball, Striker } from "./physics";
export const focusTime = 0.48,
  swingTime = 0.34;
export const skills = [
  { name: "Hỏa tiễn", icon: "fire", color: "#ff7320", speed: 1250, gravity: 1050, target: 247 },
  { name: "Băng long", icon: "ice", color: "#43eaff", speed: 940, gravity: 1780, target: 280 },
  { name: "Lôi điện", icon: "bolt", color: "#c270ff", speed: 1510, gravity: 180, target: 254 },
];
export function prepare(p: Striker, dt: number) {
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  if (p.swing) return;
  if (p.taps & 16 && !p.cooldown) {
    p.power = true;
    p.charge = 0;
    p.swing = swingTime;
    p.hit = false;
    return;
  }
  if (p.taps & 8 || p.charge > 0) {
    p.charge = Math.min(0.55, p.charge + dt);
    if (!(p.keys & 8) || p.charge >= 0.55) {
      p.force = p.charge / 0.55;
      p.charge = 0;
      p.power = false;
      p.hit = false;
      p.swing = swingTime;
    }
  }
}
export function kickAngle(p: Striker) {
  return p.power
    ? 0.64
    : p.force < 0.28
      ? 0.13 + p.force * 0.65
      : p.force < 0.76
        ? 0.6 + p.force * 0.42
        : 1.04 + p.force * 0.1;
}
export function inRange(p: Striker, b: Ball) {
  const ahead = (b.x - p.x) * p.side,
    height = p.y - b.y;
  return (
    !p.hit &&
    p.swing > 0.035 &&
    (p.power || p.swing <= 0.32) &&
    ahead >= -12 &&
    height >= -12 &&
    Math.hypot(Math.max(0, ahead - 100), Math.max(0, height - 80)) <= 50
  );
}
function contact(p: Striker, b: Ball) {
  p.contactX = (b.x - p.x) * p.side;
  p.contactHeight = p.y - b.y;
  p.hit = true;
  p.swing = 0.21;
}
// A waist-high contact while standing on the pitch is the neutral aim.
// Leave height and timing errors intact instead of homing after launch.
function aimHeight(p: Striker, b: Ball) {
  const low = Math.max(0, b.y - (floor - 34));
  return (b.y - (floor - 50)) * 0.92 + (p.y - floor) * 0.34 + (50 - (p.y - b.y)) * 0.65 + low * 4.5;
}
export function strike(p: Striker, b: Ball) {
  b.escape = 0;
  const angle = kickAngle(p);
  const speed = 760 + 515 * p.force + Math.max(0, p.vx * p.side) * 0.42;
  const goalX = p.side === 1 ? width - line : line;
  const distance = Math.abs(goalX - b.x);
  const forward = Math.max(510, Math.cos(angle) * speed);
  const t = Math.max(0.21, distance / forward);
  const aim = (bar + ledge) / 2 + aimHeight(p, b) + 48 - 122 * p.force;
  const spin = p.force < 0.28 ? -5 : p.force < 0.76 ? 13 : 22;
  const lift = (aim - b.y) / t - ((1320 + spin * forward * 0.025) * t) / 2;
  b.vx = p.side * forward + 0.14 * b.vx + 0.19 * p.vx;
  b.vy = lift * 0.78 - Math.sin(angle) * speed * 0.22 + 0.18 * p.vy + 0.105 * b.vy;
  b.spin = p.side * spin;
  b.element = -1;
  contact(p, b);
}
export function launch(p: Striker, b: Ball, goalX: number, recharge: number) {
  b.escape = 0;
  const skill = skills[p.skill];
  const dx = goalX - b.x;
  const t = Math.max(0.14, Math.abs(dx) / skill.speed);
  b.vx = dx / t + 0.12 * p.vx + 0.05 * b.vx;
  b.vy = (skill.target + aimHeight(p, b) - b.y) / t - (skill.gravity * t) / 2 + 0.12 * p.vy + 0.085 * b.vy;
  b.element = p.skill;
  b.spin = 0;
  p.skill = (p.skill + 1) % skills.length;
  p.cooldown = recharge;
  contact(p, b);
}
