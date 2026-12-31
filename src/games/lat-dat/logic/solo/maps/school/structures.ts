import {
  flagBase,
  flagDeckDepth,
  flagDeckTop,
  flights,
  backWall,
  wingBack,
  columns,
  frontage,
  dais,
  podium,
  windows,
  depth,
  wallIntervals,
  endSteps,
  entrance,
  mainParapets,
  facade,
  grounds,
  gate,
  main,
  origin,
  point,
  roomsOf,
  stairs,
  stairRails,
  handrailHeight,
  shelter,
  shelterPosts,
  storey,
  wings,
  type Site,
  type Wing,
} from "./plan";

import { annexes } from "./annexes";
import { restroomParts } from "./washrooms";

export type Finish =
  | "plaster"
  | "cream"
  | "floor"
  | "stone"
  | "stair"
  | "brick"
  | "gold"
  | "post"
  | "rail"
  | "fence"
  | "pane"
  | "gate"
  | "barrier"
  | "partition"
  | "thatch"
  | "counter"
  | "leaf";
export type Solid = { x: number; z: number; bottom: number; top: number; w: number; d: number; finish: Finish };
export type Build = (
  s: Site,
  x: number,
  y: number,
  z: number,
  w: number,
  height: number,
  d: number,
  finish: Finish,
) => void;

function buildWing(add: Build, wing: Wing) {
  const half = wing.span / 2,
    front = depth / 2;
  const { base, floors } = wing;
  const steps = Math.round(base / 0.16);
  const stage = wing.id === "main";
  const apron = stage ? entrance.projection : 0;
  const rear = wingBack(wing.id);
  const axis = (front + rear) / 2;
  add(wing, 0, 0, axis, half * 2, base, front - rear, "floor");
  if (wing.id === "rear") {
    for (let i = 0; i < steps; i++)
      add(
        wing,
        -half - (i + 0.5) * endSteps.run,
        0,
        endSteps.z,
        endSteps.run,
        base - i * 0.16,
        endSteps.width,
        "stone",
      );
  }
  if (stage) {
    const canopyDepth = entrance.projection + 0.4;
    add(wing, 0, 0, front + apron / 2, entrance.width, base, apron, "floor");
    // Portico flat roof slab, front blue parapet wall ("TIÊN HỌC LỄ - HẬU HỌC VĂN"), and center scarf board.
    add(wing, 0, base + 3.365, front + apron - canopyDepth / 2 + 0.1, entrance.width, 0.23, canopyDepth, "barrier");
    add(wing, 0, base + 3.44, front + apron + 0.04, entrance.width + 0.15, 0.99, 0.34, "barrier");
    add(wing, 0, base + 4.435, front + apron + 0.07, 1.83, 2.27, 0.16, "barrier");
    for (let i = 0; i < steps; i++) {
      add(wing, half + (i + 0.5) * endSteps.run, 0, endSteps.z, endSteps.run, base - i * 0.16, endSteps.width, "stone");
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < steps; i++) {
        const offset = entrance.width / 2 + (i + 0.5) * endSteps.run;
        add(wing, sign * offset, 0, front + apron / 2, endSteps.run, base - i * 0.16, apron, "stone");
      }
      add(
        wing,
        sign * (entrance.width / 2 - 0.1),
        base + 3.58,
        front + apron / 2 - 0.1,
        0.2,
        0.99,
        apron + 0.22,
        "cream",
      );
      add(wing, sign * (entrance.width / 2 - 1.34), base, front + apron - 0.78, 0.72, 0.74, 0.72, "gold");
      add(wing, sign * (entrance.width / 2 - 1.34), base + 0.74, front + apron - 0.78, 0.51, 2.7, 0.51, "brick");
    }
  }
  const sections = stage ? [{ x: 0, width: entrance.width, access: true }] : frontage(wing);
  for (const { x, width, access } of sections) {
    if (!access) {
      if (wing.id === "rear") {
        add(wing, x, base, 4.57, width, 0.74, 0.19, "cream");
        add(wing, x, base + 0.74, 4.57, width, 0.065, 0.27, "stone");
      }
      continue;
    }
    for (let i = 0; i < steps; i++)
      add(wing, x, 0, front + apron + (steps - i - 0.5) * 0.34, width, (i + 1) * 0.16, 0.34, "stone");
  }

  for (let level = 0; level < floors; level++) {
    const y = base + level * storey;
    if (level > 0) {
      for (const sign of [-1, 1]) {
        const edge = sign < 0 ? stairs.left : stairs.right;
        add(wing, (sign * half + edge) / 2, y - 0.2, axis, half - sign * edge, 0.2, front - rear, "floor");
        add(wing, sign * (half - 0.12), y, (facade + front) / 2, 0.21, 1.04, front - facade, "cream");
      }
      add(
        wing,
        stairs.center,
        y - 0.2,
        (front + stairs.front) / 2,
        stairs.right - stairs.left,
        0.2,
        front - stairs.front,
        "floor",
      );
    }
    const walls = new Set<number>();
    for (const room of roomsOf(wing)) {
      if (room.floor !== level) continue;
      const u = wing.turn === 2 ? wing.x - room.x : wing.turn === 1 ? wing.z - room.z : room.x - wing.x;
      // Snap the two estimates of a shared wall to the same millimetre.
      for (const s of [-1, 1]) walls.add(Math.round((u + (s * room.width) / 2) * 1000) / 1000);
    }
    for (const u of walls) add(wing, u, y, (facade + rear) / 2, 0.2, storey, facade - rear, "plaster");
    for (const x of columns(wing)) {
      if (stage && !level && Math.abs(x) < entrance.width / 2) continue;
      add(wing, x, y, 4.52, 0.44, storey, 0.44, "cream");
    }
    if (stage) {
      for (const panel of mainParapets(level)) {
        add(wing, panel.x, y, panel.z, panel.width, panel.height, 0.19, "cream");
        // Full-thickness collision envelope covering the ornamental vent tiles & coping cap so dolls never clip into the parapet.
        add(wing, panel.x, y, panel.z, panel.width, panel.height + 0.05, 0.3, "barrier");
      }
    }
    if (level === floors - 1) {
      // Top-floor flat ceiling slab, attic parapet & gable end seals (blocks camera X-ray & attic entry).
      add(wing, 0, y + storey - 0.12, axis, half * 2 + 0.56, 0.52, front - rear + 0.5, "barrier");
      for (const s of [-1, 1]) {
        add(wing, s * (half - 0.54), y + storey + 0.4, axis, 0.32, 0.72, (front - rear) * 0.54, "barrier");
      }
    }
  }
  for (const room of roomsOf(wing)) {
    const { y } = room;
    const halfWidth = room.width / 2;
    for (const corridor of [true, false]) {
      const z = corridor ? facade : backWall(room);
      for (const part of wallIntervals(room, corridor))
        add(room, part.x, y + part.y, z, part.w, part.h, 0.2, "plaster");
      for (const x of windows(room, corridor)) add(room, x, y + 0.96, z, 2, 1.72, 0.04, "pane");
    }
    if (podium(room)) {
      // Keep the lab threshold level and approach the board from the side aisle.
      const lab = room.purpose === "computing";
      const sign = lab ? -1 : 1;
      const x = sign * (halfWidth - 0.1 - dais.depth / 2);
      const front = lab ? 0.95 : 1.32;
      const length = front - rear - 0.12;
      const z = front - length / 2;
      add(room, x, y, z, dais.depth, dais.height, length, "stone");
      add(room, x - (sign * (dais.depth + dais.tread)) / 2, y, z, dais.tread, dais.step, length, "stone");
    }
  }
  if (floors === 2) staircase(add, wing);
}

function staircase(add: Build, wing: Wing) {
  const { back, lane, center, exit, landing, slab } = stairs;
  const y = wing.base;
  const rear = wingBack(wing.id);
  const stairWidth = stairs.right - stairs.left;
  // The rear door sits below the landing, not beside the stairs.
  const clearance = landing - slab;
  add(wing, (exit - 0.86 + stairs.left) / 2, y, rear, exit - 0.86 - stairs.left, 3, 0.2, "plaster");
  add(wing, (exit + 0.86 + stairs.right) / 2, y, rear, stairs.right - exit - 0.86, 3, 0.2, "plaster");
  add(wing, exit, y + clearance, rear, 1.72, 3 - clearance, 0.2, "plaster");
  // Punched square vents above the landing, with real reveals on both sides.
  const pitch = 0.43,
    hole = 0.32,
    columns = 7,
    rows = 4;
  const field = (columns - 1) * pitch + hole,
    sill = 3.15;
  const head = sill + (rows - 1) * pitch + hole;
  add(wing, center, y + 3, rear, stairWidth, sill - 3, 0.2, "plaster");
  add(wing, center, y + head, rear, stairWidth, storey * 2 - head, 0.2, "plaster");
  for (const sign of [-1, 1])
    add(
      wing,
      center + (sign * (stairWidth + field)) / 4,
      y + sill,
      rear,
      (stairWidth - field) / 2,
      head - sill,
      0.2,
      "plaster",
    );
  for (let i = 1; i < rows; i++)
    add(wing, center, y + sill + i * pitch - (pitch - hole), rear, field, pitch - hole, 0.2, "plaster");
  for (let i = 0; i < rows; i++)
    for (let j = 1; j < columns; j++)
      add(wing, center + (j - columns / 2) * pitch, y + sill + i * pitch, rear, pitch - hole, hole, 0.2, "plaster");
  for (let i = 0; i < 5; i++)
    add(
      wing,
      exit,
      0,
      i === 0 ? rear - 0.39 : rear - 0.95 - (i - 1) * 0.34,
      2.3,
      (5 - i) * 0.16,
      i === 0 ? 0.78 : 0.34,
      "stone",
    );
  add(wing, center, y + clearance, (rear + back) / 2, stairWidth, slab, back - rear, "stair");
  add(wing, flights[0].x, y, (rear + back) / 2, 2 * lane, clearance, back - rear, "stair");
  for (const flight of flights) {
    // Extend the tread to the plaster on the wall side without moving the center seam.
    const side = Math.sign(flight.x - center);
    const width = (stairs.right - stairs.left) / 2 - 0.1;
    for (const { top, z } of flight.treads) {
      const thickness = flight.start === 0 ? top : slab;
      add(wing, center + (side * width) / 2, y + top - thickness, z, width, thickness, flight.depth, "stair");
    }
  }
  // A common newel ties the two inside rails together at the turn.
  add(wing, center, y + landing, back - 0.04, 0.32, handrailHeight + 0.085, 0.16, "stair");
  for (const rail of stairRails)
    for (const post of rail.posts) {
      const width = post.heavy ? 0.13 : 0.085;
      add(wing, post.x, y + post.bottom, post.z, width, handrailHeight + post.y - post.bottom, width, "stair");
    }
}

export function structures() {
  const parts: Solid[] = [];
  const add: Build = (s, x, bottom, z, w, h, d, finish) => {
    const swap = s.turn % 2;
    parts.push({ ...point(s, x, z), w: swap ? d : w, d: swap ? w : d, bottom, top: bottom + h, finish });
  };
  for (const wing of wings) buildWing(add, wing);
  const f = flagBase;
  add(origin, f.x, 0, f.z, f.deck, flagDeckTop, flagDeckDepth, "stone");
  for (const side of [-1, 1]) {
    for (let i = 0; i < f.steps - 1; i++) {
      const z = f.z + side * (f.d / 2 - (i + 0.5) * f.inset);
      add(origin, f.x, 0, z, f.stair, (i + 1) * f.rise, f.inset, "stone");
    }
  }
  add(origin, f.x, flagDeckTop, f.z, 0.514, f.plinth, 0.514, "stone");
  add(origin, f.x, flagDeckTop + f.plinth, f.z, f.diameter, 10.18 - flagDeckTop - f.plinth, f.diameter, "post");
  annexes(add);
  for (const { x, z } of shelterPosts) add(shelter, x, 0, z, 0.16, 3, 0.16, "rail");
  restroomParts(add);
  const { west, east, north, south } = grounds;
  const start = gate.z - gate.shared,
    end = gate.z + gate.post;
  for (const z of [north, south]) add(origin, (east + west) / 2, 0, z, east - west, 2.35, 0.26, "fence");
  add(origin, west, 0, (north + south) / 2, 0.26, 2.35, south - north, "fence");
  add(origin, east, 0, (north + start) / 2, 0.26, 2.35, start - north, "fence");
  add(origin, east, 0, (south + end) / 2, 0.26, 2.35, south - end, "fence");
  for (const x of [-gate.shared, gate.shared]) add(gate, x, 0, 0.26, 0.9, 5.46, 0.9, "gate");
  add(gate, gate.post, 0, 0.26, 0.68, 3.17, 0.68, "gate");
  // Main gate archway roof & pedestrian gate header lintel (`gateway.ts`)
  add(gate, 0, 4.3, 0.26, 9.77, 1.82, 2.04, "gate");
  add(gate, gate.path, 2.75, 0.26, gate.post - gate.shared, 0.5, 0.77, "gate");
  for (const x of [-gate.shared, gate.post]) add(gate, x, 0, -gate.apron / 2, 0.36, 0.51, gate.apron, "brick");
  add(gate, (gate.post - gate.shared) / 2, 0, -gate.apron, gate.post + gate.shared + 0.36, 0.24, 0.23, "stone");
  return parts;
}

export const entryZ = point(main, 0, depth / 2 + entrance.projection).z;
