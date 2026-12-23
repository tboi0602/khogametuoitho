import { relief } from "./landforms";
import { elevation } from "./water";
import { doorway, lodge, obstacles, border, inside, clearPath } from "./forest";
import type { State } from "./rules";
import type { Flight } from "./spell";

export const maxMarks = 12;
export type Mark = Omit<Flight, "age"> & {
  id: number;
  surface: "door" | "wood" | "rock";
  open: boolean;
};
type Actor = State["actors"][number];

// Distances are measured along a single simulation step. Resolve the first
// intersection even when the entire object fits between two sampled positions.
export function firstContact(s: State, f: Flight, step: number) {
  const dx = Math.sin(f.yaw) * Math.cos(f.pitch),
    dy = Math.sin(f.pitch),
    dz = -Math.cos(f.yaw) * Math.cos(f.pitch);
  let nearest = step;
  let contact: Actor | Mark["surface"] | "ground" | null = null;
  function take(t: number, item: NonNullable<typeof contact>) {
    if (t >= 0 && t <= nearest) {
      nearest = t;
      contact = item;
    }
  }
  function cylinder(
    x: number,
    z: number,
    r: number,
    low: number,
    high: number,
    item: Actor | Mark["surface"],
  ) {
    const a = f.x - x,
      b = f.z - z;
    if (Math.abs(a) > r + nearest || Math.abs(b) > r + nearest) return;
    const speed = dx * dx + dz * dz,
      dot = a * dx + b * dz;
    const det = dot * dot - speed * (a * a + b * b - r * r);
    if (det < 0) return;
    const root = Math.sqrt(det);
    let start = Math.max(0, (-dot - root) / speed),
      end = Math.min(nearest, (-dot + root) / speed);
    if (dy) {
      const y0 = (low - f.y) / dy,
        y1 = (high - f.y) / dy;
      start = Math.max(start, Math.min(y0, y1));
      end = Math.min(end, Math.max(y0, y1));
    } else if (f.y < low || f.y > high) return;
    if (start <= end) take(start, item);
  }
  for (const a of s.actors) {
    if (a.hunter || !a.alive || a.gas > s.timers.dash - 0.32) continue;
    // A protruding head volume must not be hittable through cabin timber.
    // Check the actor's side of the wall before considering its hit volumes;
    // the open doorway remains a valid line of fire.
    if (inside(f) !== inside(a) && !clearPath(f, a, s.open, s.map)) continue;
    const jump = Math.max(0, (a.leap - 0.25) / 0.7);
    const lift = elevation(a, s.map) + 4.2 * jump * (1 - jump);
    const upright =
      jump > 0 || (a.moving && a.input.run) || a.call > s.timers.call - 2;
    // Keep the gameplay volume close to the rendered deer. The old 0.76m
    // radius made a shot visibly beside the body count as a hit, especially
    // at medium range.
    cylinder(a.x, a.z, 0.48, lift + 0.05, lift + (upright ? 2.55 : 2.2), a);
    if (!upright) {
      const reach = a.eating ? 1.32 : 0.97;
      cylinder(
        a.x + reach * Math.sin(a.facing),
        a.z - reach * Math.cos(a.facing),
        0.36,
        lift + (a.eating ? 0 : 0.93),
        lift + (a.eating ? 1.32 : 2.26),
        a,
      );
    }
  }
  const ground = relief(f, s.map);
  const nextGround = relief({ x: f.x + dx * step, z: f.z + dz * step }, s.map);
  if (f.y <= ground) take(0, "ground");
  else if (f.y + dy * step <= nextGround)
    take((step * (f.y - ground)) / (nextGround - ground - dy * step), "ground");
  for (const set of [obstacles[s.map], border]) {
    for (const [i, t] of set.entries()) {
      const r = t.radius;
      if (
        Math.abs(t.x - f.x) > nearest + r * 1.3 ||
        Math.abs(t.z - f.z) > nearest + r * 1.3
      )
        continue;
      const base = relief(t, s.map);
      if (t.rock) {
        const height = (f.y - base) / r;
        cylinder(
          t.x,
          t.z,
          r * (height > 1.46 ? 0.76 : 1),
          base,
          base + r * 1.91,
          "rock",
        );
        cylinder(
          t.x - 0.61 * r,
          t.z + 0.39 * r,
          r * 0.51,
          base,
          base + r * 0.98,
          "rock",
        );
      } else {
        const plain = s.map === "oak" || s.map === "bloom";
        const radius = plain
          ? i % 4 === 2
            ? 0.53
            : 0.65
          : s.map === "snow"
            ? 0.53
            : s.map === "mangrove"
              ? 0.56
              : 0.59;
        cylinder(
          t.x + (plain ? 0.02 * f.y : 0),
          t.z,
          Math.max(0.26, radius - 0.052 * f.y),
          base,
          base + 5.6,
          "wood",
        );
      }
    }
  }
  // Cabin panels and lintel, with an independent hinged door.
  for (const side of [-1, 1]) {
    const tx = (lodge.x + side * 3.6 - f.x) / dx,
      tz = (lodge.z + side * 3 - f.z) / dz;
    if (Math.abs(f.z + tx * dz - lodge.z) <= 3.14 && f.y + tx * dy <= 4.48)
      take(tx, "wood");
    const x = Math.abs(f.x + tz * dx - lodge.x),
      y = f.y + tz * dy;
    if (x <= 3.8 && y <= 4.48 && (side === 1 || x >= 1.2 || y >= 3.08))
      take(tz, "wood");
  }
  const angle = s.open ? -2.94 : 0,
    c = Math.cos(angle),
    sn = Math.sin(angle);
  const ox = f.x - 1.2,
    oz = f.z - doorway.z;
  const t = -(ox * sn + oz * c) / (dx * sn + dz * c);
  const along = -(ox + t * dx) * c + (oz + t * dz) * sn;
  if (along >= 0 && along <= 2.4 && f.y + t * dy <= 3.08) take(t, "door");
  return {
    x: f.x + dx * nearest,
    y: f.y + dy * nearest,
    z: f.z + dz * nearest,
    contact: contact as Actor | Mark["surface"] | "ground" | null,
  };
}
