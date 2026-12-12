import type { Fighter, Position } from "./model";
import { rig } from "./ragdoll";

type Volume = { center: Position; radius: number; head: boolean };
type HitPoint = { at: Position; head: boolean; time: number };

function volumes(fighter: Fighter): Volume[] {
  const p = fighter.points;
  const circles: Volume[] = [
    { center: { x: p[rig.head].x, y: p[rig.head].y - 3 }, radius: 14, head: true },
    { center: p[rig.chest], radius: 9, head: false },
    { center: p[rig.hips], radius: 9, head: false },
  ];
  for (const [a, b] of [[rig.chest, rig.hips], [rig.chest, rig.elbow], [rig.elbow, rig.hand],
    [rig.chest, rig.rearElbow], [rig.rearElbow, rig.rearHand], [rig.hips, rig.knee], [rig.knee, rig.foot],
    [rig.hips, rig.rearKnee], [rig.rearKnee, rig.rearFoot]]) {
    circles.push({
      center: { x: (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 },
      radius: 7, head: false,
    });
  }
  return circles;
}

export function traceFighter(from: Position, to: Position, radius: number, fighter: Fighter): HitPoint | null {
  if (Math.min(from.x, to.x) > fighter.x + 110 || Math.max(from.x, to.x) < fighter.x - 110 ||
      Math.min(from.y, to.y) > fighter.y + 100 || Math.max(from.y, to.y) < fighter.y - 100) return null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const a = dx * dx + dy * dy;
  let first: HitPoint | null = null;
  for (const volume of volumes(fighter)) {
    const rr = radius + volume.radius;
    const x = from.x - volume.center.x;
    const y = from.y - volume.center.y;
    const c = x * x + y * y - rr * rr;
    let time = 0;
    if (c > 0) {
      if (a < 1e-8) continue;
      const b = x * dx + y * dy;
      const discriminant = b * b - a * c;
      if (discriminant < 0) continue;
      time = (-b - Math.sqrt(discriminant)) / a;
      if (time < 0 || time > 1) continue;
    }
    if (!first || time < first.time) {
      first = { at: { x: from.x + time * dx, y: from.y + time * dy }, head: volume.head, time };
    }
  }
  return first;
}

export function traceBox(from: Position, to: Position, box: { x: number; y: number; w: number; h: number }, radius: number) {
  let enter = 0;
  let leave = 1;
  for (const [start, delta, min, max] of [
    [from.x, to.x - from.x, box.x - radius, box.x + box.w + radius],
    [from.y, to.y - from.y, box.y - radius, box.y + box.h + radius],
  ]) {
    if (!delta) {
      if (start < min || start > max) return null;
      continue;
    }
    const a = (min - start) / delta;
    const b = (max - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return null;
  }
  return enter;
}
