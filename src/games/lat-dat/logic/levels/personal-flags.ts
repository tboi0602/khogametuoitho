import type { V3 } from "../math";
import type { Level } from "./cloud-isle";
import { inside } from "./mechanisms";
import type { Racer } from "../rules";

export function stageOf(flag: number) {
  return flag < 16 ? flag : 4 * (flag - 16) + 2;
}
export function flagCode(flag: number) {
  return flag < 16 ? String(flag + 1).padStart(2, "0") : String.fromCharCode(65 + flag - 16);
}

// No numeric ordering between a secret and its parallel main branch.
export function nextFlag(from: number, to: number, crossed: boolean) {
  const region = Math.floor(stageOf(from) / 4),
    base = region * 4;
  if (to === from || from === 15) return false;
  if (from === base + 3) return to === base + 4;
  if (from === base) return to === base + 1;
  if (to === base + 3) return from !== base + 1 || crossed;
  return to === base + 2 || to === 16 + region;
}
export function touchFlag(level: Level, r: Racer, p: V3) {
  const gate = level.route!.marks[Math.floor(stageOf(r.flag) / 4)];
  if (
    r.pilot.flying &&
    r.flag % 4 === 1 &&
    r.flag < 16 &&
    Math.abs(p.z - gate[2]) < 1.25 &&
    Math.hypot(p.x - gate[0], p.y - gate[1]) < 3.85
  )
    r.shortcut = true;
  for (let i = 0; i < level.checkpoints.length; i++) {
    if (!nextFlag(r.flag, i, r.shortcut) || !inside(level.checkpoints[i].zone, p)) continue;
    // Crossing the air above an island must not consume a shortcut.
    if (r.pilot.flying && p.y > level.checkpoints[i].spawn[1] + 1.2) continue;
    r.flag = i;
    r.visited |= 1 << i;
    r.shortcut = false;
    return true;
  }
  return false;
}
export function abyss(level: Level, p: V3) {
  if (!level.route) return p.y < level.killY;
  const [, y] = level.checkpoints.reduce((a, b) =>
    Math.abs(p.z - b.spawn[2]) < Math.abs(p.z - a.spawn[2]) ? b : a,
  ).spawn;
  return p.y < Math.max(level.killY, y - 16);
}
