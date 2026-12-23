import type { MapId } from "./maps";
import { lakes, relief } from "./landforms";
import type { Point } from "./forest";
export const bridges = [-24, 0, 21];
export const stream = (x: number) =>
  -10 + Math.sin(x * 0.17) * 2.6 + Math.sin(x * 0.33) * 0.8;
export const mangroveStream = (x: number) =>
  -8 + Math.sin(x * 0.15 + 0.6) * 3.8 + Math.cos(x * 0.29) * 1.1;
export const pools = lakes.oak;
export const decks = bridges.map((x) => ({
  x,
  z: stream(x),
  halfWidth: 1.4,
  halfLength: 3.51,
  height: 0.185,
}));
export const mangroveDecks = [-22, -6, 11, 26].map((x) => ({
  x,
  z: mangroveStream(x),
  halfWidth: 1.45,
  halfLength: 3.3,
  height: 0.16,
}));
export const rails = decks.flatMap((d) =>
  [-1, 1].map((side) => ({
    x: d.x + side * 1.33,
    z: d.z,
    halfWidth: 0.06,
    halfLength: 3.165,
    postRadius: 0.106,
    posts: [-3, 0, 3],
  })),
);
const smooth = (n: number) => {
  const k = Math.max(0, Math.min(1, n));
  return k * k * (3 - 2 * k);
};

// Positive depth is the vertical distance below the shoreline, independent of the deck.
export function depth(p: Point, map: MapId = "oak") {
  let value =
    map === "oak"
      ? 0.69 * smooth(1 - Math.abs(p.z - stream(p.x)) / 1.72)
      : map === "mangrove"
        ? 0.58 * smooth(1 - Math.abs(p.z - mangroveStream(p.x)) / 2.15)
        : 0;
  for (const l of lakes[map]) {
    const dx = (p.x - l.x) / l.rx,
      dz = (p.z - l.z) / l.rz;
    value = Math.max(
      value,
      0.91 * smooth((1 - Math.sqrt(dx * dx + dz * dz)) * 1.72),
    );
  }
  return value;
}
export const water = (p: Point, map: MapId = "oak") => depth(p, map) > 0;
export function deckHeight(p: Point, map: MapId = "oak") {
  const list =
    map === "oak" ? decks : map === "mangrove" ? mangroveDecks : null;
  if (!list) return 0;
  for (const d of list) {
    const end = d.halfLength - Math.abs(p.z - d.z);
    if (Math.abs(p.x - d.x) <= d.halfWidth && end >= -0.65)
      return (
        d.height *
        smooth((end + 0.65) / 0.65) *
        smooth((d.halfWidth + 0.01 - Math.abs(p.x - d.x)) / 0.42)
      );
  }
  return 0;
}
export function elevation(p: Point, map: MapId = "oak") {
  return deckHeight(p, map) || relief(p, map) - depth(p, map);
}
export const wading = (p: Point, map: MapId = "oak") => elevation(p, map) < 0;
export function bridgeBlocked(p: Point, r = 0.42, map: MapId = "oak") {
  if (map !== "oak") return false;
  for (const rail of rails) {
    const dx = Math.abs(p.x - rail.x),
      dz = Math.abs(p.z - rail.z);
    if (dx > r + rail.postRadius || dz > r + rail.halfLength) continue;
    if (
      Math.max(0, dx - rail.postRadius) ** 2 +
        Math.max(0, dz - rail.halfLength) ** 2 <
      r * r
    )
      return true;
    if (
      rail.posts.some(
        (offset) =>
          dx * dx + (p.z - rail.z - offset) ** 2 < (r + rail.postRadius) ** 2,
      )
    )
      return true;
  }
  return false;
}
export function crossesRail(a: Point, b: Point, map: MapId = "oak") {
  if (map !== "oak") return false;
  for (const rail of rails) {
    const dx = b.x - a.x;
    if (Math.abs(dx) < 1e-8) continue;
    const t = (rail.x - a.x) / dx;
    if (
      t >= 0 &&
      t <= 1 &&
      Math.abs(a.z + (b.z - a.z) * t - rail.z) <= rail.halfLength
    )
      return true;
  }
  return false;
}
