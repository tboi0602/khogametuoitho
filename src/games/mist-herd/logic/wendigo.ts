import { clearPath } from "./forest";
import { elevation, crossesRail } from "./water";
import { damageBarricade } from "./barricade";
import type { State } from "./rules";
type Actor = State["actors"][number];
export const recovery = 0.8;
export const eyeHeight = 2.35;
export function eyeY(
  a: { x: number; z: number },
  jump: number,
  map: State["map"] = "oak",
) {
  return elevation(a, map) + eyeHeight + 4 * jump * (1 - jump);
}
// Test the view direction against each living hunter's vertical silhouette.
export function inReach(s: State, a: Actor) {
  const { yaw, pitch = 0 } = a.input;
  const eye = eyeY(a, Math.max(0, (a.leap - 0.25) / 0.7), s.map);
  let hit: Actor | undefined,
    best = Infinity;
  for (let i = 0; i < s.hunters; i++) {
    const h = s.actors[i];
    if (!h.alive) continue;
    const x = h.x - a.x,
      z = h.z - a.z,
      d = Math.hypot(x, z);
    const forward = x * Math.sin(yaw) - z * Math.cos(yaw);
    if (
      d > 2.35 ||
      d >= best ||
      forward < 0 ||
      Math.abs(x * Math.cos(yaw) + z * Math.sin(yaw)) > 0.48 + 0.18 * d
    )
      continue;
    const y = eye + forward * Math.tan(pitch) - elevation(h, s.map);
    if (
      y < -0.22 ||
      y > 2.42 ||
      crossesRail(a, h, s.map) ||
      !clearPath(h, a, s.open, s.map)
    )
      continue;
    hit = h;
    best = d;
  }
  return hit;
}
export function strike(s: State, a: Actor) {
  if (s.change || !s.night || s.winner || a.cool) return;
  a.cool = recovery;
  const h = inReach(s, a);
  if (!h) {
    damageBarricade(s, a);
    return;
  }
  h.alive = h.moving = false;
  h.stats.cause = "mauled";
  a.stats.kills++;
  if (!s.actors.some((p) => p.hunter && p.alive)) s.winner = "herd";
}
