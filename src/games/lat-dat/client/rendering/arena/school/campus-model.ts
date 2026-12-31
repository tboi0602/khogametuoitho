import type { CampusMesh } from "./campus-mesh";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import {
  grounds,
  wings,
  roomsOf,
  columns,
  depth,
  wingBack,
  facade,
  storey,
  entrance,
  flagBase,
  flagDeckDepth,
  flagDeckTop,
  point,
  gate,
  guardhouse,
  parkingBays,
  football,
  volleyball,
  shelter,
  canteen,
  windows,
  doorX,
  type Site,
  type Wing,
} from "../../../../logic/solo/maps/school/plan";
import { restrooms } from "../../../../logic/solo/maps/school/washrooms";

const plaster = "#f0c879",
  trim = "#ffeab3",
  tile = "#c34a2b",
  teal = "#225878",
  green = "#4a8c7d";

function roof(m: CampusMesh, span: number, d: number, y: number, z: number, tint: string) {
  const pitch = 0.29,
    run = d / 2 + 0.46;
  for (const s of [-1, 1])
    m.box(
      tint,
      0,
      y + (run * Math.tan(pitch)) / 2,
      z + (s * run) / 2,
      span + 1.05,
      0.42,
      run / Math.cos(pitch),
      s * pitch,
    );
  m.box(tint, 0, y + run * Math.tan(pitch), z, span + 1.34, 0.41, 0.51);
}

function wingModel(m: CampusMesh, wing: Wing) {
  const { span, base, floors } = wing,
    back = wingBack(wing.id),
    front = depth / 2,
    h = base + storey * floors,
    center = (back + front) / 2;
  m.box(plaster, 0, h / 2, (facade + back) / 2, span, h, facade - back);
  for (let floor = 0; floor < floors; floor++) {
    const y = base + floor * storey;
    m.box(trim, 0, y - 0.16, center, span + 0.22, 0.34, front - back + 0.5);
    if (floor > 0) m.box(trim, 0, y + 0.44, front, span, 0.91, 0.39);
  }
  for (const room of roomsOf(wing)) {
    const u = wing.turn === 1 ? wing.z - room.z : wing.turn === 2 ? wing.x - room.x : room.x - wing.x;
    m.box(teal, u + doorX(room), room.y + 1.31, facade, 1.58, 2.62, 0.26);
    for (const corridor of [true, false]) {
      for (const x of windows(room, corridor)) {
        const z = corridor ? facade : back;
        m.box("#477380", u + x, room.y + 1.79, z, 2.02, 1.7, 0.24);
        m.box(trim, u + x, room.y + 1.79, z, 0.128, 1.78, 0.29);
      }
    }
  }
  for (const x of columns(wing)) m.box(trim, x, h / 2, front - 0.29, 0.51, h, 0.51);
  m.box(trim, 0, h, center, span + 0.64, 0.37, front - back + 0.7);
  roof(m, span, front - back, h + 0.3, center, tile);
  if (wing.id === "main") {
    const { width, projection } = entrance,
      z = front + projection / 2;
    m.box("#d1b996", 0, base / 2, z, width, base, projection);
    m.box(trim, 0, base + storey, z, width, 0.36, projection);
    m.box(teal, 0, base + storey + 0.44, z + projection / 2, width, 0.86, 0.2);
    for (const side of [-1, 1])
      m.box("#aa5133", side * (width / 2 - 0.84), base + storey / 2, z + projection / 2 - 0.9, 0.79, storey, 0.79);
  }
}

function caseBody(m: CampusMesh, p: Fitting) {
  const { w, d } = p;
  m.at(p, p.y);
  m.contact(0, 0, 0, w * 1.5, d * 1.6);
  m.box(m.weathered("timber"), 0, 0.424, 0, w - 0.12, 0.848, d - 0.12);
  m.box("#ead7a2", 0, 0.859, 0, w, 0.044, d);
  m.box("#e6ce9e", 0, 0.893, 0, w - 0.1, 0.025, d - 0.1);
  const glass = m.glass();
  m.box(glass, 0, 1.5, 0, w - 0.045, 0.016, d - 0.045);
  m.box(glass, 0, 1.193, -d / 2 + 0.026, w - 0.045, 0.62, 0.016);
  for (const s of [-1, 1]) {
    m.box(glass, s * (w / 2 - 0.026), 1.193, 0, 0.016, 0.62, d - 0.045);
    for (const t of [-1, 1]) m.box("#cca461", s * (w / 2 - 0.027), 1.18, t * (d / 2 - 0.027), 0.028, 0.65, 0.028);
  }
  m.sign("THCS NGUYỄN THÁI BÌNH", 0, 0.663, d / 2 - 0.052, 1.44, 0.218, "#633f2a", "#ffdd81");
}

// Keep north, handedness and scale identical to the overhead plan. All dimensions
// after at() are campus metres, including the roof pitches and the spacing of trees.
export function campusModel(m: CampusMesh, props: Fitting[]) {
  const table = props.find((p) => p.kind === "model");
  if (!table) return;
  caseBody(m, table);
  const { west, east, north, south } = grounds;
  const cx = (west + east) / 2,
    cz = (north + south) / 2;
  const scale = Math.min((table.w - 0.17) / (east - west), (table.d - 0.17) / (south - north));
  const at = (s: { x: number; z: number; turn?: number }) => {
    const pt = point(table, (s.x - cx) * scale, (s.z - cz) * scale);
    m.at({ ...pt, turn: ((table.turn + (s.turn ?? 0)) % 4) as Site["turn"] }, table.y + 0.906, scale);
  };
  at({ x: cx, z: cz });
  for (const sign of [-1, 1]) {
    m.box(trim, 0, 0.85, (sign * (south - north)) / 2, east - west, 1.7, 0.45);
  }
  m.box(trim, west - cx, 0.85, 0, 0.45, 1.7, south - north);
  for (const [a, b] of [
    [north, gate.z - gate.shared],
    [gate.z + gate.post, south],
  ])
    m.box(trim, east - cx, 0.85, (a + b) / 2 - cz, 0.45, 1.7, b - a);
  at(gate);
  for (const x of [-gate.shared, gate.shared, gate.post]) m.box(plaster, x, 2.15, 0, 0.93, 4.3, 0.91);
  m.box(trim, 0, 5.73, 0, 9.8, 0.65, 1.86);
  m.box(teal, 0, 4.87, 0, 8.7, 1.16, 0.63);
  m.box(teal, 0, 1.52, 0, 8, 3, 0.37);
  for (const wing of wings) {
    at(wing);
    wingModel(m, wing);
  }
  for (const s of [...restrooms, guardhouse]) {
    at(s);
    m.box(plaster, 0, 1.63, 0, s.width, 3.26, s.depth);
    roof(m, s.width, s.depth, 3.29, 0, s === guardhouse ? tile : green);
  }
  at(canteen);
  m.box("#b28649", 0, 1.6, -canteen.depth / 2, canteen.width, 3.2, 0.36);
  m.box("#b28649", -canteen.width / 2, 1.6, 0, 0.36, 3.2, canteen.depth);
  roof(m, canteen.width, canteen.depth, 3.31, 0, "#c79850");
  for (const s of [...parkingBays, shelter]) {
    at(s);
    const w = s === shelter ? 9 : 14;
    for (const side of [-1, 1]) {
      for (const k of [-1, 1]) m.box("#3e6258", side * (w / 2 - 0.43), 1.4, k * 2.61, 0.28, 2.8, 0.28);
    }
    m.box(green, 0, 2.92, 0, w, 0.41, 6);
  }
  for (const pitch of [football, volleyball]) {
    at(pitch);
    const soccer = pitch === football,
      w = soccer ? 22 : 18,
      d = soccer ? 39 : 9;
    m.box(soccer ? "#cda870" : "#8daca3", 0, 0.074, 0, w + 1.7, 0.15, d + 1.7);
    for (const s of [-1, 1]) {
      m.box("#fffbe6", (s * w) / 2, 0.19, 0, 0.29, 0.08, d);
      m.box("#fffbe6", 0, 0.19, (s * d) / 2, w, 0.08, 0.29);
      if (soccer) {
        for (const t of [-1, 1]) m.box(trim, t * 2, 1.1, (s * d) / 2, 0.24, 2.2, 0.24);
        m.box(trim, 0, 2.22, (s * d) / 2, 4.25, 0.26, 0.26);
      }
    }
    if (soccer) {
      m.box("#fffbe6", 0, 0.19, 0, w, 0.08, 0.3);
      m.ring("#fffbe6", 0, 0.21, 0, 3.8, [0, 1, 0]);
    } else m.box(teal, 0, 1.85, 0, 0.23, 1, 10.6);
  }
  for (const p of props) {
    if (p.x < west || p.x > east || p.z < north || p.z > south) continue;
    if (p.kind === "meadow" || p.kind === "garden" || p.kind === "herbs") {
      at(p);
      m.box("#8bb549", 0, 0.106, 0, p.w, 0.211, p.d);
      if (p.kind === "garden") {
        m.rod("#497160", [0, 0.24, 0], [0, 1.43, 0], 0.13);
        if (p.rolling)
          for (const side of [-1, 1])
            for (const t of [-1, 1])
              m.ball("#90b94e", p.w * 0.21 * side, 0.182, p.d * 0.21 * t, p.w * 0.213, 0.57, 2.69);
      }
    } else if (p.kind === "tree") {
      at(p);
      m.rod("#805537", [0, 0, 0], [0, p.h * 0.78, 0], 0.38);
      for (let i = 0; i < 3; i++) {
        const r = p.h * (0.273 - i * 0.058);
        m.ball(["#347140", "#579139", "#7eac46"][i], 0, p.h * (0.48 + i * 0.18), 0, r, r * 0.436, r, true);
      }
    } else if (p.kind === "bougainvillea" || p.kind === "banana") {
      at(p);
      m.ball(p.kind === "banana" ? "#4e9d41" : "#eb5087", 0, p.h / 2, 0, 0.82, p.h / 2, 0.82, true);
    }
  }
  at(flagBase);
  const { steps, inset, rise, d, deck, stair, plinth } = flagBase;
  m.box("#a9a69c", 0, flagDeckTop / 2, 0, deck, flagDeckTop, flagDeckDepth);
  for (const s of [-1, 1]) {
    m.ball("#639542", s * 1.92, 0.2, 0, 1.4, 0.32, 2.14);
    for (let i = 0; i < steps - 1; i++)
      m.box("#b0aba2", 0, (i + 0.5) * rise, s * (d / 2 - (i + 0.5) * inset), stair, rise, inset);
  }
  m.box("#c2b297", 0, flagDeckTop + plinth / 2, 0, 0.514, plinth, 0.514);
  m.rod("#314f59", [0, steps * rise, 0], [0, 10.18, 0], 0.19);
  const flag = m.surface("model-flag", 96, 64, (c) => {
    c.fillStyle = "#df2527";
    c.fillRect(0, 0, 96, 64);
    c.fillStyle = "#ffda3a";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 7 : 18;
      c.lineTo(48 + Math.sin(a) * r, 32 - Math.cos(a) * r);
    }
    c.closePath();
    c.fill();
  });
  for (const yaw of [0, Math.PI]) m.face(flag, 1.275, 9.27, 0, 2.55, 1.7, yaw);
  m.flush();
}
