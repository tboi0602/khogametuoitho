import { fullWidth } from "./settings";
import { icy, pathDistance } from "./landforms";
import { water, elevation, bridgeBlocked, decks, mangroveDecks } from "./water";
import type { MapId } from "./maps";
export type Point = { x: number; z: number };
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
export const limit = fullWidth / 2;
export function inBounds(p: Point, edge: number) {
  return Math.max(Math.abs(p.x), Math.abs(p.z)) <= edge;
}
const actorRadius = 0.42;
export const lodge = { x: 0, z: 16 };
const oakCore = Array.from({ length: 42 }, (_, i) => ({
  x: ((i % 7) - 3) * 7 + 2 * Math.sin(i * 77),
  z: (Math.floor(i / 7) - 2.5) * 8 + 2 * Math.cos(i * 19),
  radius: i % 5 === 0 ? 1.25 : 0.55,
  rock: i % 5 === 0,
})).filter((t) => Math.abs(t.x) > 4 || t.z < 18);
export const fruit = [
  [-16, -16],
  [0, -16],
  [16, -16],
  [-16, 0],
  [0, 0],
  [16, 0],
  [-16, 16],
  [8, 17],
  [16, 16],
  ...[-32, -16, 0, 16, 32].flatMap((x) => [
    [x, -31],
    [x, 32],
  ]),
  [-33, -1],
  [-34, 23],
  [34, 2],
  [33, 22],
  [9, -23],
  [-9, 8],
  [-23, -20],
  [24, 8],
].map(([x, z], i) => ({ x, z, nutrition: [15, 30, 50][i % 3] }));
// Move food off ice and floodplains without changing the berry index on the wire.
function placeFruit(map: MapId) {
  const placed: typeof fruit = [];
  for (const f of fruit) {
    for (let i = 0; i < 600; i++) {
      const r = 0.86 * Math.sqrt(i),
        a = i * 2.39996;
      const p = { ...f, x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r };
      if (
        Math.max(Math.abs(p.x), Math.abs(p.z)) > 38 ||
        inside(p, 2) ||
        water(p, map) ||
        icy(p, map) ||
        placed.some((q) => distance(p, q) < 3)
      )
        continue;
      placed.push(p);
      break;
    }
  }
  return placed;
}
export const forage = {
  oak: fruit,
  snow: placeFruit("snow"),
  bloom: placeFruit("bloom"),
  glow: placeFruit("glow"),
  canyon: placeFruit("canyon"),
  cove: placeFruit("cove"),
  mangrove: placeFruit("mangrove"),
};
function layout(id: MapId, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2.39996,
      r = 4 + 19 * Math.sqrt((i + 0.5) / count);
    const ring = 6 + 7 * Math.floor(i / 15),
      arc = ((i % 15) * Math.PI * 2) / 15 + ring * 0.15;
    const x =
      id === "snow"
        ? ((i % 8) - 3.5) * 6 + 1.6 * Math.sin(i * 11)
        : id === "bloom"
          ? ring * Math.sin(arc)
          : r * Math.sin(angle);
    const z =
      id === "snow"
        ? (Math.floor(i / 8) - 2.5) * 8 + 2 * Math.cos(i * 4)
        : id === "bloom"
          ? ring * Math.cos(arc)
          : r * Math.cos(angle);
    const rock = i % (id === "snow" ? 3 : 6) === 0;
    return { x, z, rock, radius: rock ? 1.27 : 0.55 };
  }).filter(
    (t) =>
      (Math.abs(t.x) > 4 || t.z < 14) &&
      fruit.every((f) => distance(f, t) > t.radius + 1.05),
  );
}
function expanded(core: typeof oakCore, phase: number, map: MapId = "oak") {
  const more = Array.from({ length: 100 }, (_, i) => {
    const a = i * 2.39996 + phase,
      d =
        (24 + (13 * ((i * 23) % 97)) / 97) /
        Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const rock = i % 6 === 0;
    return {
      x: d * Math.cos(a),
      z: d * Math.sin(a),
      rock,
      radius: rock ? 1.35 : 0.54,
    };
  });
  return [...core, ...more].filter(
    (t) =>
      !water(t, map) &&
      !icy(t, map) &&
      (map === "oak" || pathDistance(t.x, t.z, map) > t.radius - 0.15) &&
      (map !== "oak" ||
        !decks.some(
          (d) =>
            Math.abs(t.x - d.x) < d.halfWidth + t.radius + 0.6 &&
            Math.abs(t.z - d.z) < d.halfLength + 1.3 + t.radius,
        )) &&
      (map !== "mangrove" ||
        !mangroveDecks.some(
          (d) =>
            Math.abs(t.x - d.x) < d.halfWidth + t.radius + 0.7 &&
            Math.abs(t.z - d.z) < d.halfLength + 1.3 + t.radius,
        )) &&
      !(
        Math.abs(t.x - lodge.x) < 7 + t.radius &&
        t.z > lodge.z - 8 - t.radius &&
        t.z < lodge.z + 12 + t.radius
      ) &&
      forage[map].every((f) => distance(f, t) > t.radius + 1.05),
  );
}
export const trees = expanded(oakCore, 0);
export const obstacles = {
  oak: trees,
  snow: expanded(layout("snow", 48), 0.31, "snow"),
  bloom: expanded(layout("bloom", 45), 0.61, "bloom"),
  glow: expanded(layout("glow", 56), 0.97, "glow"),
  canyon: expanded(
    [
      ...layout("canyon", 34),
      ...Array.from({ length: 44 }, (_, i) => {
        const z = -37 + Math.floor(i / 2) * 3.45;
        return {
          x: 5 * Math.sin((z - 12) * 0.195) + (i % 2 ? 1 : -1) * 6.9,
          z,
          radius: 1.86 + 0.28 * Math.cos(i),
          rock: true,
        };
      }).filter((_, i) => Math.floor(i / 2) % 5 !== 2),
    ],
    0.42,
    "canyon",
  ),
  cove: expanded(
    Array.from({ length: 70 }, (_, i) => {
      const a = i * 2.4,
        side = i % 2 ? 1 : -1;
      return {
        x: side * (13 + 5 * Math.cos(a)),
        z: 3 + 23 * Math.sin(a),
        radius: i % 7 === 0 ? 1.32 : 0.54,
        rock: i % 7 === 0,
      };
    }),
    1.46,
    "cove",
  ),
  mangrove: expanded(layout("mangrove", 52), 1.18, "mangrove"),
};
export const border = Array.from({ length: 108 }, (_, i) => {
  const angle = (i * Math.PI * 2) / 108,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const d = (44 + (i % 3)) / Math.max(Math.abs(c), Math.abs(s));
  return {
    x: c * d,
    z: s * d,
    rock: i % 4 !== 0,
    radius: i % 4 === 0 ? 0.55 : 2.45 + (i % 5) * 0.45,
  };
});

export const hunterSeat = { x: lodge.x, z: lodge.z - 0.25 };
export function inside(p: Point, extra = 0) {
  return (
    Math.abs(p.x - lodge.x) <= 3.6 + extra &&
    Math.abs(p.z - lodge.z) <= 3 + extra
  );
}
export const doorway = { x: lodge.x, z: lodge.z - 3 };
export function nearDoor(p: Point) {
  return distance(p, doorway) < 2.55;
}
export function free(p: Point, open = false, map: MapId = "oak", edge = limit) {
  if (!inBounds(p, edge)) return false;
  if (bridgeBlocked(p, actorRadius, map)) return false;
  if (inside(p, 0.45)) {
    const x = Math.abs(p.x);
    if (Math.abs(p.z - doorway.z) < 0.49) return open && x < 0.82;
    if (x > 3.04 || p.z < doorway.z) return false;
    if (p.z > lodge.z + 1.04) return false;
    return true;
  }
  for (const t of obstacles[map]) {
    if ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 <= (t.radius + actorRadius) ** 2)
      return false;
  }
  return true;
}
export function clearPath(
  a: Point,
  b: Point,
  open = false,
  map: MapId = "oak",
) {
  const x = b.x - a.x,
    z = b.z - a.z;
  for (const side of [-1, 1]) {
    const u = (lodge.x + side * 3.6 - a.x) / x,
      v = (lodge.z + side * 3 - a.z) / z;
    if (u >= 0 && u <= 1 && Math.abs(a.z + u * z - lodge.z) <= 3) return false;
    if (
      v >= 0 &&
      v <= 1 &&
      Math.abs(a.x + v * x - lodge.x) <= 3.6 &&
      !(side === -1 && open && Math.abs(a.x + v * x) < 1.1)
    )
      return false;
  }
  return obstacles[map].every((t) => {
    const k = Math.min(
      1,
      Math.max(0, ((t.x - a.x) * x + (t.z - a.z) * z) / (x * x + z * z || 1)),
    );
    return Math.hypot(t.x - a.x - k * x, t.z - a.z - k * z) > t.radius;
  });
}
export function travel(
  p: Point,
  yaw: number,
  amount: number,
  open = false,
  map: MapId = "oak",
  edge = limit,
) {
  const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.15));
  const dx = (Math.sin(yaw) * amount) / steps,
    dz = (-Math.cos(yaw) * amount) / steps;
  // Resolve axes separately so a diagonal push slides along a rail.
  for (let i = 0; i < steps; i++) {
    const speed =
      1 - 0.52 * Math.min(1, Math.max(0, -elevation(p, map)) / 0.85);
    const x = p.x + dx * speed,
      z = p.z + dz * speed;
    if (free({ x, z: p.z }, open, map, edge)) p.x = x;
    if (free({ x: p.x, z }, open, map, edge)) p.z = z;
  }
}
