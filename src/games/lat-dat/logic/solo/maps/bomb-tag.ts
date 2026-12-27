import { quarryRidges } from "./quarry-ridges";
import { piece, type Arena, type Layout, type Piece } from "./arena";
import type { BombSize } from "../../mode";
import type { Vec } from "../../math";

export type BombMineSpec = {
  size: BombSize;
  /** Initial playable half-width/depth inside the quarry (meters). */
  half: number;
  /** Minimum playable half-width after repeated shrink waves (meters). */
  minHalf: number;
  /** Wall height of the quarry rim. */
  wallH: number;
};

export const BOMB_SIZE_META: Record<BombSize, { label: string; players: string; half: number; minHalf: number }> = {
  small: { label: "Nhỏ", players: "2–3 người", half: 15, minHalf: 7.5 },
  medium: { label: "Vừa", players: "4–7 người", half: 21, minHalf: 8.5 },
  large: { label: "Lớn", players: "7–10 người", half: 28, minHalf: 9.5 },
};

function stairs(from: Vec, to: Vec, width: number, steps: number): Piece[] {
  const result: Piece[] = [];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const horiz = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const stepDepth = horiz / steps + 0.035;
  const stepH = Math.abs(dy) / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const topY = from[1] + dy * ((i + 1) / steps);
    const height = Math.max(0.45, stepH + 0.4);
    result.push(
      piece("step", [from[0] + dx * t, topY - height / 2, from[2] + dz * t], [width, height, stepDepth], yaw),
    );
  }
  return result;
}

// Both the renderer and Rapier use these tilted hexagonal prisms, including the tips.
export function crystalVertices([w, h, d]: Vec): Vec[] {
  const points: Vec[] = [[w * 0.35, h / 2, 0]];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = (Math.sin(a) * w) / 2,
      z = (Math.cos(a) * d) / 2;
    points.push([x, -h / 2, z], [x * 0.85 + w * 0.25, h * 0.24, z * 0.85]);
  }
  return points;
}

export const railOffset = (half: number) => half - 4;

function oreCart(x: number, z: number) {
  const pieces = [piece("cart", [x, 0.72, z], [2.65, 1.44, 1.74])];
  for (const side of [-1, 0, 1]) {
    const h = side ? 0.83 : 1.23;
    pieces.push(piece("crystal", [x + side * 0.68, 1.26 + h / 2, z + side * 0.22], [0.74, h, 0.76], side * 1.14));
  }
  return pieces;
}

function pad(x: number, inner: boolean): Piece {
  return {
    ...piece("pad", [x, 0, 0], [2.2, 0.04, 2.2], (-Math.sign(x) * Math.PI) / 2),
    launchSpeed: inner ? 6.2 : 8.8,
    launchY: inner ? 9.5 : 7.2,
  };
}

// Keep a clear lane between the bridge, rock outcrops and the smallest late-round boundary.
export function mineStarts(pieces: Piece[], count: number, half: number): Vec[] {
  const starts: Vec[] = [];
  const clear = (x: number, z: number) =>
    pieces.every((p) => {
      if (p.kind === "plaza") return true;
      const dx = x - p.at[0],
        dz = z - p.at[2],
        c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      return Math.abs(dx * c - dz * s) > p.size[0] / 2 + 0.85 || Math.abs(dz * c + dx * s) > p.size[2] / 2 + 0.85;
    });
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.31;
    let found = false;
    for (const offset of [0, 0.12, -0.12, 0.22, -0.22, 0.32, -0.32]) {
      for (let radius = half * 0.85; radius >= 3.7; radius -= 0.42) {
        const x = Math.sin(angle + offset) * radius,
          z = Math.cos(angle + offset) * radius;
        if (clear(x, z) && starts.every(([u, , v]) => Math.hypot(x - u, z - v) > 2.3)) {
          starts.push([x, 0.12, z]);
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      const free = [-1.6, 1.6]
        .flatMap((x) => [-2.3, 0, 2.3].map((z): Vec => [x, 2.9, z]))
        .find(([x, , z]) => starts.every(([u, , v]) => Math.hypot(x - u, z - v) > 2));
      if (!free) throw new Error("No free start on the quarry bridge");
      starts.push(free);
    }
  }
  return starts;
}

function buildMineLayout(size: BombSize, players = 10): Layout {
  const { half, minHalf } = BOMB_SIZE_META[size];
  const wallH = 5.4;
  const pieces: Piece[] = [
    piece("plaza", [0, -0.8, 0], [half * 2 + 8, 1.6, half * 2 + 8]),
    piece("timber", [0, 2.58, 0], [5.8, 0.44, 7.6]),
    ...quarryRidges(size),
  ];
  for (const side of [-1, 1]) {
    const rim = side * (half + 1.4);
    pieces.push(
      piece("stone", [0, wallH / 2, rim], [half * 2 + 5.6, wallH, 2.8]),
      piece("stone", [rim, wallH / 2, 0], [half * 2, wallH, 2.8], Math.PI / 2),
      ...stairs([0, 0, side * 9.6], [0, 2.8, side * 3.82], 3.8, 10),
      pad(side * 6.4, true),
      ...oreCart(side * half * 0.43, side * railOffset(half)),
      ...oreCart(-side * half * 0.62, side * railOffset(half)),
    );
    for (const end of [-1, 1]) {
      const x = side * 5.6,
        z = end * 5.25;
      pieces.push(
        piece("pillar", [side * 2.45, 1.18, end * 3.23], [0.62, 2.36, 0.62]),
        piece("rock", [x, 0.77, z], [3.1, 2.52, 2.8], side * 0.21),
        piece("rock", [x - side * 0.73, 0.28, z + end * 0.8], [1.78, 1.35, 1.47], end * 0.6),
        piece("rock", [x + side * 0.93, 0.22, z - end * 0.54], [1.64, 1.16, 1.64], side * 0.4),
        piece("crystal", [x, 2.33, z], [0.87, 1.95, 0.9], side * 1.3),
        piece("crystal", [x - side * 0.68, 1.95, z + end * 0.18], [0.73, 1.47, 0.68], -side * 1.12),
        piece("crystal", [x + side * 0.64, 1.86, z - end * 0.51], [0.56, 1.13, 0.65], side),
        piece("crystal", [x + side * 1.15, 0.9, z - end * 0.56], [0.51, 0.88, 0.52], side * 1.24),
        piece(
          "cargo",
          [side * (size === "small" ? 4.72 : half - 4.2), 0.72, end * (size === "small" ? 8.48 : half * 0.54)],
          [2.12, 1.44, 1.65],
          0.23 * side * end,
        ),
      );
    }
    if (size !== "small") {
      const x = side * (half - 4.5);
      pieces.push(pad(side * (half - 9), false), piece("timber", [x, 1.42, 0], [4.2, 0.4, 7.2]));
      for (const end of [-1, 1]) {
        pieces.push(...stairs([x, 0, end * 7.2], [x, 1.62, end * 3.62], 2.8, 6));
        for (const u of [-1.7, 1.7]) pieces.push(piece("pillar", [x + u, 0.61, end * 3], [0.48, 1.22, 0.48]));
      }
    }
  }
  return {
    id: "bomb-tag",
    revision: 5 + half,
    killY: -30,
    bombMine: { size, half, minHalf, wallH },
    starts: mineStarts(pieces, players, half),
    ascents: [],
    overlooks: [],
    bushes: [],
    pieces,
  };
}

export const bombTagLayout = buildMineLayout("medium");

export function bombTagArena(players: number, size: BombSize = "medium"): Arena {
  return { ...buildMineLayout(size, players), drops: [], props: [] };
}
