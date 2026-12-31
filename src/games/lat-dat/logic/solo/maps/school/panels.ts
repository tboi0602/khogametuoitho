import { point, type Site } from "./plan";
import type { Fitting } from "./fittings";

export type PanelStyle =
  "window" | "door" | "rear" | "washroom" | "stall" | "pantry" | "gate" | "cupboard" | "display" | "drawer";
type Motion = "double" | "left" | "right" | "slide" | "pull";
export type Panel = Site & {
  style: PanelStyle;
  label: string;
  wing?: "main" | "left" | "rear" | "guard";
  motion: Motion;
  inward?: boolean;
  frameless?: boolean;
  travel: number;
  cabinet?: Fitting;
  // y is measured at the centre of the opening. +z points out from the frame.
  y: number;
  width: number;
  height: number;
  open: boolean;
  fraction: number;
};
export function panel(
  site: Site,
  u: number,
  v: number,
  bottom: number,
  width: number,
  height: number,
  style: PanelStyle,
  label: string,
  motion: Motion,
  open: boolean,
  turn = 0,
): Panel {
  return {
    ...point(site, u, v),
    turn: ((site.turn + turn + 4) % 4) as Site["turn"],
    y: bottom + height / 2,
    width,
    height,
    style,
    label,
    motion,
    open,
    travel: 0,
    fraction: open ? 1 : 0,
  };
}

type Vec = { x: number; y: number; z: number };
const left = [-1] as const,
  right = [1] as const,
  pair = [-1, 1] as const;
export function leaves(s: Panel) {
  return s.motion === "double" || s.motion === "slide" ? pair : s.motion === "right" ? right : left;
}
export const reach = 3.95;
function local(s: Site, x: number, z: number) {
  return point({ x: 0, z: 0, turn: ((4 - s.turn) % 4) as Site["turn"] }, x, z);
}

// Drawing, aiming and collisions all use this same local transform.
export function leafPose(s: Panel, side: number, fraction = s.fraction) {
  const t = fraction * fraction * (3 - 2 * fraction);
  const w = s.width / leaves(s).length;
  if (s.motion === "slide")
    return { x: (side * w) / 2 + (side === -1 ? t * (w - 0.07) : 0), z: side === -1 ? 0.058 : 0, angle: 0, w };
  if (s.motion === "pull") return { x: 0, z: t * s.travel, angle: 0, w };
  const angle = (side * (s.inward ? -1 : 1) * t * Math.PI) / 2;
  return { x: (side * (s.width - w * Math.cos(angle))) / 2, z: (side * w * Math.sin(angle)) / 2, angle, w };
}

function touches(s: Panel, p: Vec, radius: number, fraction: number) {
  if (p.y >= s.y + s.height / 2 || p.y + 1.72 <= s.y - s.height / 2) return false;
  const dx = p.x - s.x,
    dz = p.z - s.z;
  const limit = s.width + radius + 0.1;
  if (Math.abs(dx) > limit || Math.abs(dz) > limit) return false;
  const q = local(s, dx, dz);
  for (const side of leaves(s)) {
    const { x, z, angle, w } = leafPose(s, side, fraction);
    const c = Math.cos(angle),
      a = Math.sin(angle);
    const u = (q.x - x) * c - (q.z - z) * a;
    const v = (q.x - x) * a + (q.z - z) * c;
    const gap = s.motion === "pull" ? Math.max(v, -v - z, 0) : Math.abs(v);
    if (Math.hypot(Math.max(0, Math.abs(u) - w / 2), gap) < radius + (s.style === "gate" ? 0.06 : 0.036)) return true;
  }
  return false;
}

export function blockedByPanel(items: Panel[], x: number, z: number, y: number, radius: number) {
  const p = { x, z, y };
  return items.some((s) => touches(s, p, radius, s.fraction));
}

export function advancePanel(s: Panel, dt: number, player: Vec | Vec[]) {
  const target = Number(s.open);
  if (s.fraction === target) return false;
  const speed = s.style === "gate" ? 0.94 : s.style === "window" ? 2.7 : 2.25;
  const next = Math.max(0, Math.min(1, s.fraction + (s.open ? 1 : -1) * Math.min(dt, 0.08) * speed));
  // Sweep even a long gate in small increments. Reverse on contact instead of trapping the player.
  const steps = Math.ceil((Math.abs(next - s.fraction) * s.width * 2.36) / 0.09);
  for (let i = 1; i <= steps; i++) {
    const fraction = s.fraction + ((next - s.fraction) * i) / steps;
    if (
      Array.isArray(player) ? player.some((p) => touches(s, p, 0.23, fraction)) : touches(s, player, 0.23, fraction)
    ) {
      s.open = !s.open;
      return true;
    }
  }
  s.fraction = next;
  return true;
}

export type SightTest = (eye: Vec, dir: Vec, distance: number, item: Panel) => boolean;
export function pickPanel(items: Panel[], eye: Vec, dir: Vec, visible?: SightTest) {
  const { hit, frame } = panelRay(items, eye, dir, reach, visible);
  return hit ?? frame;
}

export function panelRay(items: Panel[], eye: Vec, dir: Vec, distance: number, visible?: SightTest) {
  let best = distance,
    fallback = reach;
  let hit: Panel | undefined, frame: Panel | undefined;
  for (const s of items) {
    const dx = eye.x - s.x,
      dz = eye.z - s.z;
    if (Math.abs(dx) > distance + s.width || Math.abs(dz) > distance + s.width) continue;
    const p = local(s, dx, dz),
      d = local(s, dir.x, dir.z);
    // Empty space in an open doorway is a secondary target. A visible latch beyond it takes priority.
    function test(x: number, z: number, angle: number, width: number, empty: boolean) {
      const c = Math.cos(angle),
        a = Math.sin(angle),
        denom = d.z * c + d.x * a;
      if (Math.abs(denom) < 0.00001) return;
      const t = ((x - p.x) * a + (z - p.z) * c) / denom;
      if (t <= 0 || t > (empty ? fallback : best) || Math.abs(eye.y + t * dir.y - s.y) > s.height / 2 + 0.025) return;
      const along = (p.x + t * d.x - x) * c - (p.z + t * d.z - z) * a;
      if (Math.abs(along) > width / 2 + 0.043 || (visible && !visible(eye, dir, t, s))) return;
      if (empty) {
        fallback = t;
        frame = s;
      } else {
        best = t;
        hit = s;
      }
    }
    for (const side of leaves(s)) {
      const { x, z, angle, w } = leafPose(s, side);
      test(x, z, angle, w, false);
    }
    if (s.fraction > 0 && s.motion !== "pull") test(0, 0, 0, s.width, true);
  }
  return { hit, frame, distance: best };
}
