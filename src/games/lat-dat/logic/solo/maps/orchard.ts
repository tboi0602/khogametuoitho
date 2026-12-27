import { gardenFence, GATE_CENTERS } from "./orchard-fence";
import { COOP, coopPieces } from "./orchard-coop";
import { piece, type Arena, type Piece } from "./arena";
import { gardenSettings, type GardenSettings } from "../orchard/settings";
import { backGarden } from "./orchard-planting";
import type { Vec } from "../../math";

export const BEAM_LENGTH = 7;
export const BEAM_ANGLE = 0.37;
export const RUSTLE_SECONDS = 1.25;
export const HOME = { x: 0, z: 18.3 };
export { COOP } from "./orchard-coop";
export const GUARD_STARTS: Vec[] = [
  [6.6, 0, -6.5],
  [-6.8, 0, -5.8],
  [14.5, 0, -9.4],
  [-14.5, 0, -9.4],
  ...[-18, -13, -7, 7, 13].map((x): Vec => [x, 0, 1]),
];
export const BANK = 8;
export const FARMHOUSE = [0, -5.3];
export const BOATS = [{ x: 0, z: 20.9, loaded: true }, ...[-15, -5, 5, 15].map((x) => ({ x, z: 10, loaded: false }))];
export const CROSSINGS = GATE_CENTERS;
export const DITCH_END = 19;
export type Flat = { x: number; z: number };
export const distance = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearCoop = (p: Flat) => distance(p, COOP) < 3.2;
export const nearHome = (p: Flat) => Math.abs(p.x) < 3.1 && p.z > 16.9 && p.z < 22;

export function fruitAt(tree: Flat & { gold: boolean }, slot: number) {
  const angle = (slot * Math.PI) / 2 + 0.22 + 0.55 * Math.sin(tree.x);
  return { x: tree.x + Math.sin(angle) * 1.48, z: tree.z + Math.cos(angle) * 1.48, y: 1.42 + (tree.gold ? 1.34 : 0) };
}

// Fixed decks and gunwales match the height of the seats and tapered hull.
function boatPieces({ x, z, loaded }: (typeof BOATS)[number]) {
  const parts = [piece("plaza", [x, -0.39, z], [3.2, 0.16, 1.56])];
  for (const side of [-1, 1]) {
    parts.push(
      piece("plaza", [x, -0.2, z + side * 0.79], [2.3, 0.46, 0.11]),
      piece("plaza", [x + side * 1.4, -0.22, z], [0.41, 0.24, 1.36]),
      piece("plaza", [x + side * 2.09, -0.18, z], [1.17, 0.24, 0.87]),
      piece("plaza", [x + side * 2.74, 0.03, z], [0.48, 0.48, 0.3]),
    );
  }
  parts.push(piece("plaza", [x, -0.27, z], [0.41, 0.24, 1.55]));
  if (loaded) for (const u of [-1.15, 0.18, 1.25]) parts.push(piece("plaza", [x + u, 0.21, z], [0.92, 0.72, 0.98]));
  return parts;
}

function housePieces([x, z]: number[]) {
  return [
    piece("plaza", [x, 0.115, z + 2.9], [8.26, 0.23, 1.4]),
    piece("plaza", [x, 0.055, z + 3.79], [2.98, 0.11, 0.46]),
    piece("cargo", [x, 1.75, z + 0.12], [7.94, 3.5, 4.75]),
    piece("plaza", [x - 3.76, 3.35, z + 3.45], [0.1, 6.7, 0.1]),
    ...[-1, 1].flatMap((side) => [
      piece("cargo", [x + side * 3.22, 0.55, z + 2.8], [0.98, 1.1, 0.98]),
      ...[1.21, 3.73].map((u) => piece("pillar", [x + side * u, 1.75, z + 2.56], [0.22, 3.5, 0.22])),
      { ...piece("plaza", [x, 4.07, z + side * 1.65], [9.15, 0.24, 3.68]), pitch: side * 0.46 },
    ]),
  ];
}

function layout(settings: GardenSettings) {
  const half = settings.width / 2;
  const fence = gardenFence(settings.width);
  const { trees, hedges } = backGarden(fence.edge);
  const palms: Vec[] = [];
  const pieces: Piece[] = [
    piece("grass", [0, -1, (BANK - half) / 2], [2 * half, 2, half + BANK]),
    piece("grass", [0, -1, 16], [2 * half, 2, 8]),
    ...CROSSINGS.flatMap((x) => {
      const width = x ? 2.1 : 2.9;
      return [
        piece("timber", [x, 0, 10], [width, 0.14, 4.3]),
        ...[-1, 1].map((side) => piece("plaza", [x + side * (width / 2 + 0.12), 0.47, 10], [0.14, 1.03, 4.27])),
      ];
    }),
    ...fence.pieces,
    ...BOATS.flatMap(boatPieces),
    ...housePieces(FARMHOUSE),
    ...coopPieces(),
    piece("stone", [0, 2, -half], [half * 2, 4, 0.6]),
    ...trees.flatMap(({ x, z, gold }) => [
      piece("pillar", [x, 1.95, z], [0.8, 3.9, 0.8]),
      ...(gold
        ? [
            piece("step", [x, 0.32, z + 2.3], [2.4, 0.64, 1.3]),
            piece("timber", [x, 1.22, z], [3.6, 0.24, 3.6]),
            ...[-1, 1].map((side) => piece("pillar", [x + side * 1.5, 0.55, z], [0.18, 1.1, 0.18])),
          ]
        : []),
    ]),
  ];
  for (const side of [-1, 1]) {
    // The canal ends inside the map. Its whole outer bank is playable.
    pieces.push(
      piece("grass", [(side * (half + DITCH_END)) / 2, -1, 10], [half - DITCH_END, 2, 4]),
      piece("stone", [side * half, 2, (20 - half) / 2], [0.6, 4, 20 + half]),
      piece("girder", [side * 10, 0.51, -7.4], [4.8, 1.02, 0.18]),
    );
    for (const [x, z] of [
      [17, 7],
      [22, 17],
      [half - 2.8, 14],
      [half - 2.5, -8],
      [half - 3, -20],
      [side > 0 ? 16.8 : 23, side > 0 ? -2.8 : -3],
      ...(side > 0 ? [[20.5, -0.9], [24, 9.7]] : []),
      [7, 18],
      [6, -half + 2],
    ]) {
      const h = 5 + Math.abs(x % 4);
      palms.push([side * x, h, z]);
      pieces.push(piece("pillar", [side * x, h / 2, z], [0.57, h, 0.57]));
    }
  }
  const obstacles = pieces.filter(
    (b) =>
      b.kind === "pillar" || b.kind === "cargo" || b.kind === "girder" || b.kind === "stone" || b.kind === "step",
  );
  return { settings, edge: fence.edge, trees, hedges, palms, pieces, obstacles };
}
export type Garden = ReturnType<typeof layout>;
export function orchardArena(settings = gardenSettings(), players = 10): Arena {
  const garden = layout(settings);
  const starts: Vec[] = [
    [0, 0, 14],
    [-10, 0, 14],
    [10, 0, 14],
    [-2, 0, 15],
    [2, 0, 15],
    [-18, 0, 15],
    [18, 0, 15],
    [-12, 0, 15],
    [12, 0, 15],
    [5, 0, 15],
  ];
  return {
    id: "mango-orchard",
    revision: 7 + settings.width,
    killY: -0.85,
    starts: starts.slice(0, players),
    props: [],
    drops: [],
    bushes: [],
    ascents: [],
    overlooks: [],
    garden,
    pieces: garden.pieces,
  };
}
export const orchard = orchardArena();
