import * as T from "three";
import type { Arena } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c } from "../palette";

const CRANE_YELLOW = "#e8b634";
const CRANE_DARK = "#bf8e22";
const CAB_GLASS = "#4fa4d8";
const STEEL_RED = "#b4483a";
const STEEL_TEAL = "#3d8594";
const STEEL_GREY = "#657480";
const WOOD = "#b8824c";
const WOOD_DARK = "#855933";
const CONE_ORANGE = "#f06a26";
const HAZARD_BLACK = "#2a333b";
const BRICK_RED = "#c75d42";
const PIPE_GREY = "#9ca5ab";
const FLAG_RED = "#c94030";

function towerCrane(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, yaw: number, mastH = 19, boomL = 17) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];

  // Heavy concrete & steel crane pedestal base.
  stone.box(STEEL_GREY, 2.6, 0.7, 2.6, ...at(0, 0.35, 0), yaw);
  // Four corner legs of the yellow lattice mast + horizontal & diagonal braces.
  const mw = 0.72;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stone.box(CRANE_YELLOW, 0.22, mastH, 0.22, ...at(sx * mw, mastH / 2 + 0.5, sz * mw), yaw);
    }
  }
  const bays = Math.floor(mastH / 2.2);
  for (let i = 0; i < bays; i++) {
    const by = 1.6 + i * 2.2;
    for (const side of [-1, 1]) {
      stone.box(CRANE_DARK, mw * 2, 0.14, 0.14, ...at(0, by, side * mw), yaw);
      stone.box(CRANE_DARK, 0.14, 0.14, mw * 2, ...at(side * mw, by, 0), yaw);
    }
  }

  // Operator cab with blue tinted glass just below the jib.
  const cabY = mastH - 1.6;
  stone.box(CRANE_YELLOW, 1.9, 1.9, 2.1, ...at(1.2, cabY, 0), yaw);
  stone.box(CAB_GLASS, 1.2, 1.0, 1.85, ...at(1.62, cabY + 0.18, 0), yaw);

  // Top A-frame apex + counterweight jib (back) + long horizontal boom (front).
  const jibY = mastH + 0.9;
  stone.add(new T.ConeGeometry(1.15, 3.6, 4).rotateY(Math.PI / 4), CRANE_YELLOW, ...at(0, jibY + 1.8, 0), yaw);
  stone.box(CRANE_YELLOW, 6.2, 1.0, 1.25, ...at(-3.1, jibY, 0), yaw);
  stone.box(PIPE_GREY, 2.2, 1.65, 1.8, ...at(-5.2, jibY - 0.1, 0), yaw);

  // Forward horizontal lattice jib boom.
  stone.box(CRANE_YELLOW, boomL, 0.24, 1.1, ...at(boomL / 2, jibY - 0.45, 0), yaw);
  stone.box(CRANE_YELLOW, boomL, 0.24, 0.34, ...at(boomL / 2, jibY + 0.55, 0), yaw);
  for (let i = 1; i < boomL; i += 2.2) {
    stone.box(CRANE_DARK, 0.14, 1.05, 1.1, ...at(i, jibY + 0.05, 0), yaw);
  }

  // Hanging steel hoist cable + black/yellow pulley hook + suspended bundle of red girders!
  const hookX = boomL * 0.72;
  const cableH = 6.2;
  leaves.box(HAZARD_BLACK, 0.09, cableH, 0.09, ...at(hookX, jibY - 0.5 - cableH / 2, 0), yaw);
  leaves.box(CRANE_YELLOW, 0.75, 0.9, 0.55, ...at(hookX, jibY - 0.6 - cableH, 0), yaw);
  leaves.box(HAZARD_BLACK, 0.78, 0.22, 0.58, ...at(hookX, jibY - 0.6 - cableH, 0), yaw);
  // Suspended bundle of red steel I-beams hanging cleanly high overhead.
  const loadY = jibY - 2.3 - cableH;
  for (const dz of [-0.45, 0, 0.45]) {
    leaves.box(STEEL_RED, 4.4, 0.34, 0.32, ...at(hookX, loadY, dz), yaw);
  }
  for (const dx of [-1.4, 1.4]) {
    leaves.box(HAZARD_BLACK, 0.07, 1.7, 0.07, ...at(hookX + dx, loadY + 0.9, 0), yaw);
  }
}

function woodenWatchtower(stone: Shapes, leaves: Shapes, x: number, y: number, z: number, height = 6.4) {
  const half = 1.45;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stone.box(WOOD_DARK, 0.26, height, 0.26, x + sx * half, y + height / 2, z + sz * half);
    }
  }
  // Mid & top wooden decks + wooden guardrails.
  stone.box(WOOD, half * 2.25, 0.26, half * 2.25, x, y + height * 0.5, z);
  stone.box(WOOD, half * 2.35, 0.28, half * 2.35, x, y + height, z);
  for (const side of [-1, 1]) {
    stone.box(WOOD_DARK, half * 2.3, 0.16, 0.16, x, y + height + 0.85, z + side * half);
    stone.box(WOOD_DARK, 0.16, 0.16, half * 2.3, x + side * half, y + height + 0.85, z);
    // Diagonal cross-braces on lower bay.
    stone.add(
      new T.BoxGeometry(0.16, height * 0.78, 0.16).rotateZ(side * 0.48),
      WOOD,
      x,
      y + height * 0.36,
      z + side * half,
    );
  }
  // Wooden ladder climbing one face.
  for (const sx of [-0.36, 0.36]) stone.box(WOOD_DARK, 0.1, height + 0.4, 0.1, x + sx, y + height / 2, z + half + 0.16);
  for (let ry = 0.6; ry < height; ry += 0.65) stone.box(WOOD, 0.78, 0.08, 0.08, x, y + ry, z + half + 0.16);
  // Red construction flag flying at the watchtower corner.
  stone.box(WOOD_DARK, 0.1, 2.8, 0.1, x + half, y + height + 1.4, z - half);
  leaves.box(FLAG_RED, 1.6, 0.82, 0.07, x + half + 0.82, y + height + 2.35, z - half);
}

function concreteFrame(stone: Shapes, x: number, y: number, z: number) {
  const w = 5.4,
    d = 4.2,
    floors = 2,
    fh = 2.6;
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 1]) {
      stone.box("#b8c1c6", 0.42, floors * fh + 0.9, 0.42, x + sx * (w / 2), y + (floors * fh + 0.9) / 2, z + sz * (d / 2));
      // Protruding dark rebar rods on roof columns.
      stone.box(STEEL_GREY, 0.08, 0.85, 0.08, x + sx * (w / 2), y + floors * fh + 1.15, z + sz * (d / 2));
    }
  }
  for (let f = 1; f <= floors; f++) {
    stone.box("#cbd2d6", w + 0.6, 0.32, d + 0.6, x, y + f * fh, z);
  }
  // Side metal tubular scaffolding frame.
  const scX = x + w / 2 + 1.15;
  for (const sz of [-1.5, 0, 1.5]) stone.box(STEEL_GREY, 0.1, floors * fh + 0.6, 0.1, scX, y + (floors * fh) / 2, z + sz);
  for (let f = 1; f <= floors; f++) {
    stone.box(WOOD, 1.0, 0.12, 3.4, scX - 0.35, y + f * fh - 0.2, z);
  }
}

function trafficCone(stone: Shapes, x: number, y: number, z: number) {
  stone.box(CONE_ORANGE, 0.56, 0.09, 0.56, x, y + 0.045, z);
  stone.add(new T.ConeGeometry(0.22, 0.72, 8), CONE_ORANGE, x, y + 0.42, z);
  stone.add(new T.CylinderGeometry(0.11, 0.16, 0.16, 8), "#f5f7f8", x, y + 0.46, z);
}

function hazardBarrier(stone: Shapes, x: number, y: number, z: number, yaw = 0) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  for (const side of [-0.95, 0.95]) {
    stone.box(STEEL_GREY, 0.12, 0.92, 0.52, ...at(side, 0.46, 0), yaw);
  }
  stone.box(CRANE_YELLOW, 2.3, 0.36, 0.12, ...at(0, 0.72, 0), yaw);
  for (let i = -2; i <= 2; i++) {
    stone.box(HAZARD_BLACK, 0.2, 0.37, 0.14, ...at(i * 0.44, 0.72, 0), yaw);
  }
}

function brickPallet(stone: Shapes, x: number, y: number, z: number, yaw = 0) {
  stone.box(WOOD_DARK, 1.75, 0.16, 1.35, x, y + 0.08, z, yaw);
  stone.box(BRICK_RED, 1.48, 0.62, 1.12, x, y + 0.47, z, yaw);
  stone.box("#b24e36", 1.28, 0.32, 0.92, x, y + 0.94, z, yaw);
}

function cableSpool(stone: Shapes, x: number, y: number, z: number) {
  stone.add(new T.CylinderGeometry(0.68, 0.68, 0.12, 12), WOOD, x, y + 0.08, z);
  stone.add(new T.CylinderGeometry(0.46, 0.46, 0.76, 12), c.rope, x, y + 0.48, z);
  stone.add(new T.CylinderGeometry(0.68, 0.68, 0.12, 12), WOOD, x, y + 0.88, z);
}

function concretePipes(stone: Shapes, x: number, y: number, z: number, yaw = 0) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  for (const [lx, ly] of [
    [-0.44, 0.4],
    [0.44, 0.4],
    [0, 1.12],
  ] as const) {
    stone.add(new T.CylinderGeometry(0.38, 0.38, 1.7, 10).rotateX(Math.PI / 2), PIPE_GREY, ...at(lx, ly, 0), yaw);
    stone.add(new T.CylinderGeometry(0.24, 0.24, 1.74, 10).rotateX(Math.PI / 2), HAZARD_BLACK, ...at(lx, ly, 0), yaw);
  }
}

export function constructionScenery(stone: Shapes, leaves: Shapes, arena: Arena) {
  // Sculpt chunky floating rocky island undersides + protruding steel I-beams under every main concrete deck.
  for (const p of arena.pieces) {
    if (p.kind !== "steel" || p.at[1] > 0) continue;
    const [x, y, z] = p.at,
      [w, h, d] = p.size;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const depth = 2.6 + (i % 4) * 1.15;
      stone.add(
        new T.IcosahedronGeometry(1).scale(w * 0.19, depth, d * 0.19),
        i % 2 ? c.cliff : c.cliffDeep,
        x + Math.sin(a) * w * 0.33,
        y - h / 2 - depth * 0.85,
        z + Math.cos(a) * d * 0.33,
      );
    }
    // Protruding red & teal I-beams bracing the underside of each concrete island.
    stone.box(STEEL_TEAL, w * 0.72, 0.55, 0.55, x, y - h / 2 - 0.6, z + d * 0.36);
    stone.box(STEEL_RED, 0.55, 0.55, d * 0.72, x + w * 0.36, y - h / 2 - 0.6, z);
    // Exterior side wooden scaffolding racks hanging off the slab flanks.
    for (const side of [-1, 1]) {
      const rx = x + side * (w / 2 + 0.65);
      stone.box(WOOD, 0.9, 0.14, Math.min(8, d * 0.42), rx, y - 0.9, z);
      stone.box(WOOD, 0.9, 0.14, Math.min(8, d * 0.42), rx, y - 2.3, z);
      for (const ez of [-2.4, 0, 2.4]) {
        stone.box(WOOD_DARK, 0.14, 3.2, 0.14, rx + side * 0.35, y - 1.5, z + ez);
      }
    }
  }

  // Render every walkable-deck construction prop from the single-source-of-truth `arena.props` list.
  for (const p of arena.props) {
    switch (p.kind) {
      case "crane":
        towerCrane(stone, leaves, p.at[0], p.at[1], p.at[2], p.yaw, p.mastH, p.boomL);
        break;
      case "watchtower":
        woodenWatchtower(stone, leaves, p.at[0], p.at[1], p.at[2], p.height);
        break;
      case "concrete-frame":
        concreteFrame(stone, p.at[0], p.at[1], p.at[2]);
        break;
      case "brick-pallet":
        brickPallet(stone, p.at[0], p.at[1], p.at[2], p.yaw);
        break;
      case "hazard-barrier":
        hazardBarrier(stone, p.at[0], p.at[1], p.at[2], p.yaw);
        break;
      case "traffic-cone":
        trafficCone(stone, p.at[0], p.at[1], p.at[2]);
        break;
      case "cable-spool":
        cableSpool(stone, p.at[0], p.at[1], p.at[2]);
        break;
      case "concrete-pipes":
        concretePipes(stone, p.at[0], p.at[1], p.at[2], p.yaw);
        break;
    }
  }
}
