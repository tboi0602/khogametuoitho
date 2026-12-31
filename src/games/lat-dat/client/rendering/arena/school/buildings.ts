import { frontageDetails } from "./frontage-details";
import { palmMat } from "./palm-hut";
import { bluePaint, whitePaint } from "./windows";
import {
  doorX as entranceX,
  backWall,
  wingBack,
  point,
  columns,
  entrance,
  mainParapets,
  windows,
  wallIntervals,
  stairs,
  facade,
  roomsOf,
  storey,
  type Wing,
} from "../../../../logic/solo/maps/school/plan";
import type { Finish, Solid } from "../../../../logic/solo/maps/school/structures";
import { teachingWall } from "./school-walls";
import type { CampusMesh } from "./campus-mesh";
import { stairPaint } from "./patina";
import { serviceDetails } from "./service-details";
import { perimeterWall } from "./perimeter";

const cream = "#f5e4be",
  gold = "#e2b251",
  jade = "#1d4f52";
const palette: Record<Finish, string> = {
  plaster: "#f0cc7d",
  thatch: "#b08b55",
  cream,
  floor: "#d6c1a2",
  stone: "#9f9f98",
  stair: stairPaint,
  brick: "#963c2c",
  gold,
  post: "#d6d2c1",
  rail: jade,
  fence: "#ead3a6",
  pane: jade,
  gate: jade,
  barrier: jade,
  counter: jade,
  partition: "#96c5bd",
  leaf: "#3c7576",
};

export function shell(m: CampusMesh, parts: Solid[]) {
  const surfaces = {
    thatch: palmMat(m, false),
    plaster: m.weathered("stucco"),
    brick: m.weathered("masonry"),
    floor: m.weathered("ceramic"),
    stone: m.weathered("slate"),
  };
  const finishes = { ...palette, ...surfaces };
  for (const p of parts) {
    const { x, z, w, d, top, bottom, finish } = p;
    if (finish === "gate" || finish === "counter" || finish === "pane" || finish === "barrier") continue;
    if (finish === "post") {
      m.rod(finishes.post, [x, bottom, z], [x, top, z], w / 2);
      continue;
    }
    if (finish === "fence") {
      perimeterWall(m, p);
      continue;
    }
    m.box(finishes[finish], x, (top + bottom) / 2, z, w, top - bottom, d);
    if (finish === "stone") m.box("#d9d9ce", x, top - 0.018, z + d / 2, w + 0.025, 0.035, 0.024);
  }
  m.flush();
}

function windowFrame(m: CampusMesh, x: number, z: number, light: boolean) {
  const paint = light ? whitePaint : bluePaint;
  for (const side of [-1, 1]) {
    m.box(paint, x + side * 0.981, 1.82, z, 0.068, 1.72, 0.225);
    m.box(paint, x, 1.82 + side * 0.834, z, 2, 0.06, 0.225);
  }
  m.box(cream, x, 0.957, z, 2.21, 0.096, 0.37);
  for (let i = 0; i < 4; i++) m.box("#604f3e", x, 2.86 + i * 0.088, z + 0.108, 1.89, 0.054, 0.024);
  m.box(cream, x, 3.22, z, 2.13, 0.08, 0.29);
}

function dressRoom(m: CampusMesh, room: ReturnType<typeof roomsOf>[number]) {
  m.at(room, room.y);
  const doorX = entranceX(room);
  const light = room.wing !== "main";
  const frame = light ? whitePaint : bluePaint;
  const back = backWall(room),
    span = facade - back;
  const lab = room.purpose === "computing";
  const inside = m.weathered(lab ? "stucco" : "lime");
  const half = room.width / 2;
  for (const side of [-1, 1])
    m.face(inside, side * (half - 0.104), 1.82, (facade + back) / 2, span - 0.2, 3.64, (-side * Math.PI) / 2);
  // Paint only the wall pieces, leaving the real window and door openings unobstructed.
  for (const front of [true, false]) {
    const z = front ? facade - 0.104 : back + 0.104,
      yaw = front ? Math.PI : 0;
    for (const part of wallIntervals(room, front)) {
      const h = Math.min(part.h, storey - 0.2 - part.y);
      m.face(inside, part.x, part.y + h / 2, z, part.w, h, yaw);
    }
  }
  for (const x of windows(room, true)) windowFrame(m, x, facade, light);
  for (const x of windows(room, false)) windowFrame(m, x, back, light);
  for (const side of [-1, 1]) {
    const xx = doorX + side * 0.753;
    m.box(frame, xx, 1.27, facade, 0.085, 2.54, 0.29);
  }
  m.box(frame, doorX, 2.51, facade, 1.6, 0.083, 0.27);
  frontageDetails(m, room, doorX);
  m.box("#a87b53", 0, 0.08, back + 0.12, room.width - 0.2, 0.16, 0.06);
  for (const side of [-1, 1])
    m.box("#a87b53", side * (room.width / 2 - 0.135), 0.08, (facade + back) / 2, 0.065, 0.16, span - 0.19);
  // Faint grime where walls and skirting meet the tiled floor.
  const shade = m.surface(
    "wainscot",
    8,
    96,
    (c) => {
      const gradient = c.createLinearGradient(0, 0, 0, 96);
      gradient.addColorStop(0, "#513e1c00");
      gradient.addColorStop(0.65, "#47321c0d");
      gradient.addColorStop(1, "#35201847");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 8, 96);
    },
    false,
  );
  shade.transparent = true;
  shade.depthWrite = false;
  m.face(shade, 0, 0.48, back + 0.107, room.width - 0.21, 0.95);
  for (const s of [-1, 1]) {
    m.face(shade, s * (room.width / 2 - 0.108), 0.48, (facade + back) / 2, span - 0.21, 0.95, (-s * Math.PI) / 2);
    m.face(
      shade,
      s * (room.width / 2 - 0.48),
      0.01,
      (facade + back) / 2,
      span - 0.21,
      0.73,
      (s * Math.PI) / 2,
      -Math.PI / 2,
    );
  }
  if (room.purpose === "computing") m.at({ ...point(room, 0, back + facade), turn: 0 }, room.y);
  teachingWall(m, room);
  m.at(room, room.y);
  for (const x of [-room.width / 4, room.width / 4]) {
    m.rod("#7e7967", [x, 3.3, -1.25], [x, 3.7, -1.25], 0.025);
    m.ball(lab ? "#eee7cb" : "#487c70", x, 3.28, -1.25, 0.16, 0.13, 0.16);
    m.fan(x, 3.31, -1.25, false, lab ? "#efe6cd" : undefined);
    for (const y of [3.255, 3.295]) m.ring("#cda65c", x, y, -1.25, 0.154, [0, 1, 0]);
    m.rod("#33635e", [x, 3.55, -1.25], [x, 3.67, -1.25], 0.095);
    for (const z of [-3.27, 0.96]) m.box("#fffbe1", x, 3.53, z, 1.36, 0.092, 0.18);
  }
}

function roof(m: CampusMesh, w: number, y: number, d: number) {
  const pitch = 0.264,
    len = d / 2 / Math.cos(pitch);
  const tiles = m.weathered("terracotta");
  for (const s of [-1, 1]) {
    // Crisp 512px 8x-AF clay roof slopes (skipping sub-pixel 3D ridge strips eliminates distant moiré buzzing & saves ~1600 boxes).
    m.box(tiles, 0, y + 0.66, (d * s) / 4, w, 0.16, len, s * pitch);
    // Clean fascia trim along each outer eave edge
    m.box("#9c402a", 0, y + 0.66 - (len / 2) * Math.sin(pitch), (s * d) / 2, w + 0.08, 0.11, 0.08);
    for (let i = 0; i < 16; i++) {
      const width = d * (1 - i / 16);
      m.box(cream, s * (w / 2 - 0.54), y + 0.68 + (i / 16 - 0.5) * len * Math.sin(pitch), 0, 0.18, 0.105, width);
    }
  }
  // Weathered mortar ridge cap along the roof spine
  m.box("#8e3725", 0, y + 0.8 + (len * Math.sin(pitch)) / 2, 0, w + 0.19, 0.18, 0.22);
}

export function building(m: CampusMesh, wing: Wing) {
  const back = wingBack(wing.id),
    center = (back + 4.8) / 2,
    span = 4.8 - back;
  const w = wing.span,
    main = wing.id === "main";
  for (const room of roomsOf(wing)) dressRoom(m, room);
  for (let level = 0; level < wing.floors; level++) {
    m.at(wing, wing.base + level * storey);
    for (const x of columns(wing)) {
      if (main && !level && Math.abs(x) < entrance.width / 2) continue;
      m.box(gold, x, 3.56, 4.52, 0.62, 0.14, 0.6);
      m.box("#e3b960", x, 0.2, 4.52, 0.52, 0.4, 0.5);
    }
    if (main) {
      if (level) for (let x = -w / 2; x < w / 2; x += 4) m.arch(x + 2, storey);
      for (const { x, z, width, height } of mainParapets(level)) {
        m.box("#fff5d8", x, height, z, width, 0.098, 0.34);
        const count = Math.floor(width / 0.8);
        for (let j = 0; j < count; j++) {
          const cx = x + (j - (count - 1) / 2) * 0.68;
          for (const face of [-1, 1]) {
            m.box("#fffcdf", cx, height * 0.53, z + face * 0.11, 0.43, 0.4, 0.06);
            for (const a of [-1, 1])
              for (const b of [-1, 1])
                m.box("#937e5b", cx + a * 0.079, height * 0.53 + b * 0.079, z + face * 0.145, 0.114, 0.116, 0.012);
          }
        }
      }
    }
    m.box(cream, 0, storey - 0.14, 4.57, w + 0.8, 0.27, 0.69);
    if (level === wing.floors - 1) m.box("#fff4cf", 0, storey - 0.04, center, w + 0.51, 0.13, span + 0.45);
    else {
      // White soffit wraps the stair opening rather than spanning the two flights.
      const gap = stairs.right - stairs.left;
      for (const s of [-1, 1]) {
        const edge = stairs.center + (s * gap) / 2;
        m.box("#f5e8cc", ((s * w) / 2 + edge) / 2, storey - 0.216, center, w / 2 - s * edge, 0.03, span);
      }
      m.box("#f5e8cc", stairs.center, storey - 0.216, (stairs.front + 4.8) / 2, gap, 0.03, 4.8 - stairs.front);
    }
    if (level === 0 && main) {
      const eaveTiles = m.weathered("terracotta");
      for (const side of [-1, 1]) {
        m.box(eaveTiles, side * (w / 4 + entrance.width / 4), 3.59, 4.92, (w - entrance.width) / 2, 0.14, 0.99, 0.24);
        m.box(eaveTiles, side * (w / 2 + 0.12), 3.59, 3.81, 0.99, 0.14, 3.23, 0, -side * 0.24);
        m.box("#8f3825", side * (w / 2 + 0.59), 3.45, 3.81, 0.054, 0.13, 3.23);
      }
    }
    if (level === wing.floors - 1) {
      m.at({ ...point(wing, 0, center), turn: wing.turn }, wing.base + level * storey);
      m.box("#fff1cd", 0, storey + 0.19, 0, w + 0.78, 0.42, span + 0.74);
      m.box(gold, 0, storey + 0.37, 0, w + 0.98, 0.098, span + 0.85);
      roof(m, w + 1, storey + 0.47, span + 0.98);
    }
  }
  m.flush();
}

export function serviceBuildings(m: CampusMesh) {
  serviceDetails(m, roof);
  m.flush();
}
