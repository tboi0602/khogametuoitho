import { turfHeight } from "./turf";

// Metres. Looking out from the main building, x runs to the right and -z points ahead.
// The perimeter is an estimate based on the historical area, not a survey.
export const grounds = { west: -83, east: 36, north: -105, south: 44 };
export const storey = 3.84;

export const depth = 9.6;

export const facade = 2.25;
export type Site = { x: number; z: number; turn: 0 | 1 | 2 | 3 };
export const origin: Site = { x: 0, z: 0, turn: 0 };
export function point(site: Site, u: number, v: number) {
  const { x, z, turn } = site;
  if (turn === 1) return { x: x + v, z: z - u };
  if (turn === 2) return { x: x - u, z: z - v };
  if (turn === 3) return { x: x - v, z: z + u };
  return { x: x + u, z: z + v };
}

export type Wing = Site & {
  id: "main" | "left" | "rear";
  title: string;
  span: number;
  floors: number;
  base: number;
};
export const main: Wing = { id: "main", title: "Dãy chính", x: 0, z: 31, turn: 2, span: 48, floors: 2, base: 0.8 };
// The courtyard spans 104.8 m between corridor edges. Keep equipment and furniture at human scale.
export const left: Wing = {
  id: "left",
  title: "Dãy trái",
  x: -24.25,
  z: -28.4,
  turn: 1,
  span: 96,
  floors: 1,
  base: 0.48,
};
// Start the rear wing flush with the front flower strip of Dãy trái (~x = -18.5) rather than overhanging past the shelter.
export const rear: Wing = { id: "rear", title: "Dãy cuối", x: 3.5, z: -92, turn: 0, span: 44, floors: 1, base: 0.32 };
export const wings = [main, left, rear];
export const middle = -26.2;
export const football: Site = { x: -56, z: -10, turn: 0 };
export const volleyball: Site = { x: -56, z: -71.4, turn: 1 };
export const shelter: Site = { x: -25.1, z: -80.2, turn: 0 };
export const shelterPosts = [-4.1, 0, 4.1].flatMap((x) => [-3.4, 3.4].map((z) => ({ x, z })));
export const gardenCenter = { x: rear.x, z: rear.z - 8.8 };

// Looking out from the yard, local +x is the right side of the main gate.
export const gate = { x: grounds.east, z: middle, turn: 3, shared: 4, post: 6.72, path: 5.36, apron: 9.7 } as const;
export const guardhouse = {
  title: "Bảo vệ",
  x: 32,
  z: gate.z + 10.5,
  turn: 3,
  width: 4.8,
  depth: 4.2,
  base: 0.36,
} as const;
export const canteen = { title: "Căn tin", x: -65, z: 21.4, turn: 1, width: 10, depth: 8.6, base: 0.13 } as const;
export const services = [canteen, guardhouse] as const;
export const parkingBays: Site[] = [
  ...Array.from({ length: 7 }, (_, i) => ({
    x: grounds.west + 3.4,
    z: grounds.north + 13.3 + i * 14,
    turn: 1 as const,
  })),
  ...[7.45, 21.45].map((offset) => ({ x: grounds.west + offset, z: grounds.north + 3.35, turn: 0 as const })),
];

export type Purpose =
  | "class"
  | "chemistry"
  | "biology"
  | "computing"
  | "council"
  | "union"
  | "equipment"
  | "music"
  | "office"
  | "administration"
  | "library";
export type Room = Site & { y: number; floor: number; wing: Wing["id"]; name: string; purpose: Purpose; width: number };
export function roomsOf(wing: Wing) {
  const rooms: Room[] = [];
  function add(u: number, width: number, name: string, purpose: Purpose, floor = 0) {
    rooms.push({
      ...point(wing, u, 0),
      turn: wing.turn,
      y: wing.base + floor * storey,
      floor,
      wing: wing.id,
      width,
      name,
      purpose,
    });
  }
  if (wing.id === "main") {
    const half = wing.span / 2;
    const bay = (from: number, to: number, name: string, purpose: Purpose, floor = 0) =>
      add((from + to) / 2, to - from, name, purpose, floor);
    bay(-half, -14, "Phòng Sinh học", "biology");
    bay(-14, stairs.left, "Phòng Hóa học", "chemistry");
    bay(stairs.right, half, "Phòng Tin học", "computing");
    const leftMid = (stairs.left - half) / 2,
      rightMid = (stairs.right + half) / 2;
    bay(-half, leftMid, "Lớp A", "class", 1);
    bay(leftMid, stairs.left, "Lớp B", "class", 1);
    bay(stairs.right, rightMid, "Lớp C", "class", 1);
    bay(rightMid, half, "Lớp D", "class", 1);
  } else if (wing.id === "left") {
    let edge = -wing.span / 2;
    const next = (width: number, name: string, purpose: Purpose) => {
      add(edge + width / 2, width, name, purpose);
      edge += width;
    };
    next(12, "Phòng Hội đồng", "council");
    next(6, "Phòng Đội", "union");
    next(6, "Phòng Thiết bị", "equipment");
    for (const letter of "ABCDE") next(12, "Lớp " + letter, "class");
    next(12, "Âm nhạc · Hội nghị", "music");
  } else {
    add(-17.5, 9, "Hiệu trưởng", "office");
    add(-8.5, 9, "Phó hiệu trưởng", "office");
    add(1, 10, "Văn phòng", "administration");
    add(14, 16, "Thư viện", "library");
  }
  return rooms;
}

export const library = roomsOf(rear)[3];
// A single rear plane per wing, including the computer lab and the Đội office.
export const wingBack = (id: Wing["id"]) => (id === "rear" ? -depth / 2 : id === "left" ? -6.45 : -6.05);
export const backWall = (room: Room) => wingBack(room.wing);
export const dais = { depth: 2.12, height: 0.32, step: 0.16, tread: 0.3 };
export function doorX(r: Room) {
  if (r.purpose === "computing") return -r.width / 2 + 3.65;
  if (r.purpose === "library" || r.purpose === "office") return -r.width / 2 + 2;
  if (r.purpose === "union") return -0.38;
  if (r.purpose === "equipment") return -1.33;
  if (r.purpose === "music") return 3.61;
  if (r.purpose === "class" || r.purpose === "biology" || r.purpose === "chemistry") return r.width / 2 - 3.6;
  return r.width / 2 - (r.wing === "rear" ? 2 : 1.36);
}
// The blue table and the single rear window share a centerline.
export const unionTableX = -0.28;
export function windows(r: Room, corridor: boolean) {
  if (r.purpose === "council" && corridor) return [-4.59];
  if (r.wing === "rear" && corridor && doorX(r) < 0) return [0, r.width / 2 - 2];
  if (r.purpose === "equipment") return corridor ? [1.36] : [0];
  if (r.purpose === "union") return corridor ? [] : [unionTableX];
  if (r.purpose === "computing" && corridor) {
    const first = doorX(r) + 3.56,
      last = r.width / 2 - 1.36;
    return Array.from({ length: 5 }, (_, i) => first + ((last - first) * i) / 4);
  }
  const count = r.purpose === "computing" ? 5 : corridor ? (r.wing === "rear" ? 2 : 1) : 2;
  const end = corridor ? doorX(r) - 1 : r.width / 2;
  const pitch = (end + r.width / 2) / count;
  return Array.from({ length: count }, (_, i) => -r.width / 2 + pitch * (i + 0.5));
}
// Shared wall segments keep the plaster, interior paint and collision openings aligned.
export function wallIntervals(r: Room, corridor: boolean) {
  const half = r.width / 2;
  const door = doorX(r);
  const gaps = windows(r, corridor).map((x) => ({ x, half: 1, bottom: 0.96, top: 2.68 }));
  if (corridor) gaps.push({ x: door, half: 0.78, bottom: 0, top: 2.54 });
  const segments: { x: number; w: number; y: number; h: number }[] = [];
  function fill(a: number, b: number, y: number, top: number) {
    if (b > a && top > y) segments.push({ x: (a + b) / 2, w: b - a, y, h: top - y });
  }
  let edge = -half;
  for (const gap of gaps.sort((a, b) => a.x - b.x)) {
    const a = gap.x - gap.half,
      b = gap.x + gap.half;
    fill(edge, a, 0, storey);
    fill(a, b, 0, gap.bottom);
    fill(a, b, gap.top, storey);
    edge = b;
  }
  fill(edge, half, 0, storey);
  return segments;
}
export const podium = (r: Room) =>
  r.purpose === "class" || r.purpose === "computing" || r.purpose === "biology" || r.purpose === "chemistry";
// Local x is measured from the courtyard facing the building. The doorway
// and the upper flight share the same axis all the way to the back yard.
const center = -1.33,
  lane = 1.05;
export const stairs = {
  front: 1.62,
  back: -2.22,
  lane,
  center,
  left: center - 2 * lane - 0.14,
  right: center + 2 * lane + 0.14,
  exit: center - lane,
  landing: 2.24,
  slab: 0.16,
};
export const flights = [
  { x: center + lane, from: stairs.front, to: stairs.back, start: 0, end: stairs.landing, count: 14 },
  { x: center - lane, from: stairs.back, to: stairs.front, start: stairs.landing, end: storey, count: 10 },
].map((flight) => {
  const run = (flight.to - flight.from) / flight.count;
  const rise = (flight.end - flight.start) / flight.count;
  const treads = Array.from({ length: flight.count }, (_, i) => ({
    z: flight.from + run * (i + 0.5),
    top: flight.start + (i + 1) * rise,
  }));
  return { ...flight, treads, depth: Math.abs(run) };
});

// On the way up, the open side is on the left of each flight.
const outerEdge = center + 2 * lane;
const railInset = 0.075;
export const stairRails = [
  ...flights.map((flight) => {
    const x = center + Math.sign(flight.x - center) * railInset;
    return {
      start: { x, y: flight.start, z: flight.from },
      end: { x, y: flight.end, z: flight.to },
      posts: flight.treads.map(({ top, z }, i) => ({
        x,
        z,
        bottom: top,
        y: top - (flight.end - flight.start) / (2 * flight.count),
        heavy: i === 0 || i === flight.count - 1,
      })),
    };
  }),
  levelRail(center - railInset, stairs.front + 0.04, outerEdge, stairs.front + 0.04, storey),
];

function levelRail(x: number, z: number, endX: number, endZ: number, y: number) {
  const count = Math.ceil(Math.hypot(endX - x, endZ - z) / 0.32);
  return {
    start: { x, y, z },
    end: { x: endX, y, z: endZ },
    posts: Array.from({ length: count + 1 }, (_, i) => ({
      x: x + ((endX - x) * i) / count,
      z: z + ((endZ - z) * i) / count,
      bottom: y,
      y,
      heavy: i === 0 || i === count,
    })),
  };
}
export const handrailHeight = 0.96;
export const flagBase = {
  x: 0,
  z: -5.5,
  w: 6.76,
  d: 4.64,
  deck: 2.56,
  stair: 1.36,
  steps: 4,
  diameter: 0.156,
  rise: 0.27,
  inset: 0.441,
  plinth: 0.725,
};
export const flagDeckDepth = flagBase.d - 2 * (flagBase.steps - 1) * flagBase.inset;
export const flagDeckTop = flagBase.steps * flagBase.rise;
export function flagBedEdge(z: number) {
  const inside = flagBase.stair / 2;
  return inside + (flagBase.w / 2 - inside) * Math.sqrt(Math.max(0, 1 - ((2 * z) / flagBase.d) ** 2));
}
export const entrance = { width: 14, projection: 5.3 };
// Trim the ground-floor railing at the two edges of the portico.
// The floor above retains full bays, including the ones over the stage.
export function mainParapets(level: number) {
  const limit = level === 0 ? entrance.width / 2 : 0;
  const sections = [];
  for (let edge = main.span / 2; edge > limit; edge -= 4) {
    const width = Math.min(4, edge - limit);
    for (const side of [-1, 1]) {
      sections.push({ x: side * (edge - width / 2), z: 4.57, width, height: level === 0 ? 0.8 : 0.99 });
    }
  }
  return sections;
}

export const endSteps = { z: 3.35, width: 1.9, run: 0.34 };
// The two strips terminate at the leading edge of the raised portico.
export const sideRun = Math.round(main.base / 0.16) * endSteps.run;
const turfSpan = (main.span - entrance.width) / 2 - sideRun;
export const frontLawns = [-1, 1].map((side) => ({
  x: (side * (main.span - turfSpan)) / 2,
  z: main.z - (depth + entrance.projection) / 2,
  rolling: false,
  w: turfSpan,
  d: entrance.projection,
}));
// Leave a generous ~7 m promenade along Dãy trái, keep the central flagpole walk at 4 m,
// and extend both lawn rows closer to Dãy cuối's shade trees so the rear walkway feels authentic.
export const gardens = [
  { west: -11.5, east: -2.0 },
  { west: 2.0, east: grounds.east - 1.8 },
].flatMap(({ west, east }) =>
  [-71.25, -49.95].map((z) => ({ x: (west + east) / 2, z, w: east - west, d: 18.5, rolling: true })),
);
export const lawns = [...gardens, ...frontLawns];
export const mirrorCenter = { x: -2.87, y: 1.61, z: facade - 0.246 };

// Keep end supports on the tile slab, and keep columns clear of doors.
export function columns(wing: Wing) {
  const gap = wing.id === "left" ? 3 : 4;
  const count = wing.span / gap;
  const entrances =
    wing.id === "main" ? [] : roomsOf(wing).map((r) => (wing.id === "left" ? wing.z - r.z : r.x - wing.x) + doorX(r));
  return Array.from({ length: count + 1 }, (_, i) => {
    if (i === 0 || i === count) return Math.sign(i - 1) * (wing.span / 2 - 0.29);
    const x = -wing.span / 2 + i * gap;
    const door = entrances.find((a) => Math.abs(a - x) < 1.23);
    return door === undefined ? x : door + (x >= door ? 1.29 : -1.29);
  });
}

// Flower strips and knee walls stop at the same openings as the access steps.
export function frontage(wing: Wing) {
  const sections: { x: number; width: number; access: boolean }[] = [];
  let edge = -wing.span / 2;
  const section = (to: number, access: boolean) => {
    if (to > edge) sections.push({ x: (edge + to) / 2, width: to - edge, access });
    edge = to;
  };
  for (const r of roomsOf(wing)) {
    const entrance = (wing.turn === 1 ? wing.z - r.z : r.x - wing.x) + doorX(r);
    section(entrance - 1.48, false);
    section(Math.min(wing.span / 2, entrance + 1.48), true);
  }
  section(wing.span / 2, false);
  return sections;
}
export const herbBeds = [
  "Tía tô",
  "Sả",
  "Hẹ",
  "Húng quế",
  "Nha đam",
  "Rau má",
  "Gừng",
  "Cải xanh",
  "Rau dền",
  "Hành lá",
  "Rau muống",
  "Ngải cứu",
  "Lá lốt",
  "Kinh giới",
  "Diếp cá",
  "Mồng tơi",
  "Bạc hà",
  "Nghệ",
  "Cà chua",
  "Ớt",
  "Đinh lăng",
  "Húng lủi",
  "Rau ngót",
  "Cúc tần",
].map((label, i) => ({
  x: gardenCenter.x + ((i % 12) - 5.5) * 3.65,
  z: gardenCenter.z + (i < 12 ? 1.62 : -1.62),
  label,
  w: 3.05,
  d: 1.84,
}));

export const spots = [
  { label: "Sân chào cờ", x: -0.97, z: 3.65, y: 0, yaw: Math.PI - 0.047, pitch: 0.166 },
  { label: "Hành lang lầu 1", x: 1, z: 27.55, y: main.base + storey, yaw: -Math.PI / 2, pitch: -0.07 },
  { label: "Phòng Tin", x: -19, z: 32.85, y: main.base, yaw: Math.PI / 2, pitch: -0.06 },
  { label: "Dãy trái", x: -15.9, z: -2, y: 0, yaw: -1.52, pitch: 0.05 },
  { label: "Ban giám hiệu", x: -15.5, z: rear.z + 8.7, y: 0, yaw: -0.15, pitch: 0.12 },
  { label: "Thư viện", x: 19, z: rear.z + 8.7, y: 0, yaw: -0.12, pitch: 0.1 },
  { label: "Cổng trường", x: 19.8, z: gate.z + 3.45, y: 0, yaw: 1.76, pitch: 0.095 },
  { label: "Sân bóng đá", x: -46, z: 12.2, y: 0, yaw: 2.17, pitch: 0.1 },
  { label: "Sân bóng chuyền", x: -50, z: volleyball.z - 2.1, y: 0, yaw: 1.83, pitch: 0.045 },
  { label: "Căn tin", ...point(canteen, 1.3, 12.9), y: 0, yaw: -Math.PI / 2 - 0.11, pitch: 0.049 },
  { label: "Vườn thuốc", x: 26.86, z: gardenCenter.z, y: 0, yaw: -Math.PI / 2, pitch: -0.24 },
  { label: "WC học sinh", x: -35.2, z: 24.94, y: 0, yaw: Math.PI + 0.28, pitch: 0.06 },
  { label: "Nhà xe", x: -74.01, z: 3.42, y: 0, yaw: -Math.PI / 2, pitch: 0.017 },
  { label: "Bảo vệ", ...point(guardhouse, -0.75, 5.4), y: 0, yaw: 1.71, pitch: 0.06 },
  { label: "Bãi cỏ", x: 0, z: -56.7, y: 0, yaw: 1.04, pitch: -0.08 },
  { label: "WC giáo viên", x: -28.23, z: -81.2, y: 0, yaw: -1.15, pitch: 0.05 },
  { label: "Từ sảnh chính", x: 0, z: 22.52, y: main.base, yaw: 0, pitch: -0.05 },
];
// Correspondence with the four reference photographs, in upload order.
export const viewpoints = [7, 8, 12, 16];

// The classroom stops use the same axes as the interior plan.
function roomView(room: Room, label: string, u: number, v: number, heading: number, pitch = -0.07) {
  return { label, ...point(room, u, v), y: room.y, yaw: heading - (room.turn * Math.PI) / 2, pitch };
}
const halls = roomsOf(main),
  side = roomsOf(left),
  firstClass = side.find((r) => r.purpose === "class")!,
  music = side.find((r) => r.purpose === "music")!,
  offices = roomsOf(rear);
// The hands and handlebars share this frame, in model metres before scaling.
export const bicyclePose = { scale: 1.115, x: -0.324, z: 0.174, gripX: 0.2825, gripY: 1.0155, gripZ: 0.1995 };
export const teacherSpot: Site = { ...point(side[0], 1.48, 6.99), turn: left.turn };
export const roomViews = [
  roomView(firstClass, "Lớp A", -5.42, -1.65, Math.PI / 2, 0.015),
  roomView(halls[1], "Hóa học", 2.24, -1.35, -Math.PI / 2),
  roomView(halls[0], "Sinh học", 2.15, -1.35, -Math.PI / 2),
  roomView(side[0], "Hội đồng", -3.67, -4.02, 2.29, -0.105),
  roomView(side[1], "Phòng Đội", -2.21, 0.48, 0.82, -0.08),
  roomView(music, "Âm nhạc", -4.95, -1.96, 1.57, -0.015),
  roomView(music, "Sân khấu Âm nhạc", 0.96, -1.98, 1.57, 0.04),
  roomView(side[2], "Phòng Thiết bị", -1.34, 1.4, 0.46, -0.14),
  { ...roomView(side[0], "Cô và xe đạp", 2.52, 9.43, -0.519, -0.247), y: 0 },
  { ...roomView(side[0], "Cô giáo", 1.45, 8.39, -0.047, -0.067), y: 0 },
  { ...roomView(side[0], "Trước Hội đồng", 2.34, 11.67, -0.14, -0.118), y: 0 },
  roomView(side[0], "Điều em muốn nói", 6.63, 3.41, 0, -0.117),
  roomView(side[1], "Ảnh khai giảng", -0.88, -1.8, -Math.PI / 2, 0.065),
  ...[offices[0], offices[1], offices[3]].map((r) =>
    roomView(r, r.purpose === "library" ? "Trong thư viện" : r.name, doorX(r), 1.69, 0.67, -0.12),
  ),
  { ...roomView(side[0], "Hiên Hội đồng", -4.6, 6.9, 0, 0.06), y: 0 },
  { label: "Trong WC nam", x: -33.11, z: 36.57, y: 0.13, yaw: Math.PI, pitch: -0.13 },
  { label: "Bồn tiểu WC nam", x: -35.58, z: 37.29, y: 0.13, yaw: 0.889, pitch: -0.16 },
  { label: "Trong WC nữ", x: -39.44, z: 30.65, y: 0.13, yaw: -2.34, pitch: -0.14 },
  roomView(side[1], "Bàn họp Đội", -1.7, -1.22, 0.48, -0.33),
  roomView(offices[3], "Mô hình trường", 3.85, 1.09, 0, -0.384),
  roomView(offices[3], "Sảnh thu nhỏ", 3.85, -3.73, Math.PI, -0.34),
  roomView(offices[0], "Bàn trà", -1.87, 0.53, 0.768, -0.39),
  { label: "Mái đầu hồi", x: -27.26, z: 25.46, y: 0, yaw: 2.2, pitch: 0.56 },
  { label: "Khung thành", x: football.x + 5.6, z: football.z - 16, y: 0, yaw: -0.93, pitch: -0.11 },
  {
    label: "Vòi phun",
    x: gardens[0].x + 2.91,
    z: gardens[0].z + 3.56,
    y: turfHeight(2.91 / gardens[0].w, 3.56 / gardens[0].d),
    yaw: -0.68,
    pitch: -0.13,
  },
  { label: "Cầu thang", ...point(main, stairs.exit, 5.78), y: main.base, yaw: Math.PI, pitch: 0.01 },
  { label: "Bậc chào cờ", x: -0.56, z: flagBase.z - 6.15, y: 0, yaw: Math.PI - 0.087, pitch: -0.046 },
  {
    label: "Tranh cầu thang",
    ...point(main, stairs.left + 1.91, 3.35),
    y: main.base,
    yaw: Math.PI - 0.662,
    pitch: -0.013,
  },
  { label: "Bãi cỏ trước Thư viện", x: 8.5, z: -60.6, y: 0, yaw: 0.74, pitch: -0.144 },
  { label: "Bãi cỏ cạnh cổng", x: 12.48, z: -32.37, y: 0, yaw: 0.39, pitch: -0.13 },
  { label: "Góc cổng trường", x: 22.85, z: -28.89, y: 0, yaw: 0.863, pitch: -0.079 },
  { label: "Thư viện xanh", ...point(side[1], -0.05, 12.96), y: 0, yaw: -Math.PI / 2, pitch: -0.009 },
  { label: "Mặt tiền tòa chính", x: -0.74, z: 11.3, y: 0, yaw: Math.PI - 0.076, pitch: 0.321 },
  { label: "Bệ cờ", x: -2.68, z: flagBase.z - 10.75, y: 0, yaw: Math.PI - 0.239, pitch: 0.276 },
  roomView(halls[5], "Lớp trên lầu", -3.44, -1.38, Math.PI / 2, 0.001),
  roomView(firstClass, "Cuối lớp", 2.5, -1.6, -Math.PI / 2, -0.045),
  roomView(firstClass, "Cửa sổ trắng", -firstClass.width / 4, -5.12, 0, 0.075),
  roomView(halls[4], "Cửa sổ xanh", -halls[4].width / 4, -4.98, -0.04, 0.06),
  roomView(side[0], "Gương phòng Hội đồng", -3.72, 0.02, Math.PI - 0.37, 0.05),
  { label: "Góc sân thể dục", x: -45.5, z: volleyball.z + 0.4, y: 0, yaw: -Math.PI / 2, pitch: -0.025 },
  { label: "Sảnh chào cờ", x: 1.34, z: 17.43, y: 0, yaw: Math.PI + 0.15, pitch: 0.1 },
  { label: "Góc nhà xe", x: -76.1, z: -82, y: 0, yaw: -0.39, pitch: 0.03 },
  roomView(side[1], "Bàn chữ L", 1.31, -2.38, 2.98, -0.238),
  { label: "Cổng học sinh", ...point(gate, gate.path, -2.84), y: 0, yaw: -Math.PI / 2, pitch: 0.02 },
  roomView(halls[2], "Máy tính", -4.21, -1.93, -1.57, -0.012),
  roomView(halls[2], "Cửa phòng Tin", doorX(halls[2]), 4.14, 0, -0.17),
  { label: "Bậc đầu hồi", x: -26.72, z: 25.07, y: 0, yaw: 2.16, pitch: 0.014 },
  {
    label: "Chiếu nghỉ",
    ...point(main, flights[0].x, stairs.back - 0.27),
    y: main.base + stairs.landing,
    yaw: Math.PI - 0.42,
    pitch: 0.04,
  },
  { label: "Sau hè", x: 10, z: 38.47, y: 0, yaw: -1.94, pitch: 0.07 },
  { label: "Mái che", x: -29.71, z: shelter.z + 1.43, y: 0, yaw: -1.23, pitch: 0.015 },
  { label: "Tường rào", x: 28.3, z: grounds.north + 5.75, y: 0, yaw: 0.03, pitch: -0.05 },
  { label: "Lan can sảnh", ...point(main, 1.65, 4.04), y: main.base + storey, yaw: -0.87, pitch: -0.29 },
  { label: "Trong căn tin", ...point(canteen, -0.79, 3.98), y: canteen.base, yaw: -Math.PI / 2 + 0.17, pitch: -0.14 },
  { label: "Quầy bánh kẹo", ...point(canteen, -1.42, -0.86), y: canteen.base, yaw: -2.26, pitch: -0.46 },
  { label: "Sau quầy", ...point(canteen, -4.31, -1.71), y: canteen.base, yaw: 1.09, pitch: -0.26 },
  { label: "Bàn ăn", ...point(canteen, 1.57, 2.04), y: canteen.base, yaw: -1.11, pitch: -0.4 },
  { label: "Hông căn tin", ...point(canteen, -0.44, 2.15), y: canteen.base, yaw: -0.24, pitch: -0.05 },
  { label: "Lối sau trường", x: -51.9, z: 22.91, y: 0, yaw: -3.09, pitch: 0.02 },
  { label: "Hoa giấy", x: 0, z: -82.2, y: 0, yaw: Math.PI, pitch: -0.1 },
  { label: "Bàn đá", x: shelter.x + 2.15, z: shelter.z + 1.16, y: 0, yaw: -Math.PI / 2, pitch: -0.39 },
  { label: "Bục phát biểu", ...point(main, 6.46, 7.47), y: main.base, yaw: 1.64, pitch: -0.096 },
  { label: "Cỏ trước sảnh", x: -12.35, z: 15.46, y: 0, yaw: -2.74, pitch: -0.082 },
  { label: "Kho thức ăn", ...point(canteen, -4.11, -0.41), y: canteen.base, yaw: Math.PI / 2, pitch: -0.14 },
  { label: "Bên hông bảo vệ", x: 27.54, z: guardhouse.z - 4.94, y: 0, yaw: 2.43, pitch: 0.05 },
  { label: "Gốc bàng", x: -15, z: 5.4, y: 0, yaw: 2.4, pitch: 0.38 },
  { label: "Vòi nước", x: -31.25, z: -79.68, y: 0, yaw: -1.01, pitch: -0.09 },
  roomView(firstClass, "Cửa lớp", doorX(firstClass), 3.49, 0.23, -0.08),
  roomView(side[0], "Tủ gỗ Hội đồng", -0.96, 0.3, Math.PI, -0.17),
  roomView(offices[0], "Tủ gỗ Hiệu trưởng", 2.65, -3.14, Math.PI / 2, -0.19),
  roomView(side[1], "Tủ trống kèn", 1.25, -4.79, Math.PI / 2, -0.39),
  { label: "Ngoài cổng lớn", ...point(gate, 0, -8.96), y: 0, yaw: -Math.PI / 2, pitch: 0.251 },
  { label: "Bậc bên sảnh", x: -11.61, z: 18.9, y: 0, yaw: 2.48, pitch: -0.071 },
  { label: "Bậc bên Hiệu trưởng", x: rear.x - rear.span / 2 - 2.6, z: rear.z + 6.5, y: 0, yaw: 1.06, pitch: -0.176 },
  { label: "Vườn chuối", x: -47.8, z: 27.8, y: 0, yaw: -2.85, pitch: -0.084 },
  { label: "Sau căn tin", ...point(canteen, -0.34, -6.14), y: 0, yaw: -1.45, pitch: -0.05 },
  { label: "Góc Hội đồng", x: -10.5, z: 8.9, y: 0, yaw: -2.37, pitch: 0.085 },
  { label: "Cổng lớn", ...point(gate, 0, 3.84), y: 0, yaw: Math.PI / 2, pitch: -0.08 },
  { label: "Lối nam", x: -29.12, z: 36.18, y: 0, yaw: -2.21, pitch: 0 },
  { label: "Lối nữ", x: -46.9, z: 28.57, y: 0, yaw: 2.06, pitch: 0 },
  {
    label: "Từ vế trên",
    ...point(main, stairs.center - 0.44, stairs.front - 0.16),
    y: main.base + storey,
    yaw: -2.14,
    pitch: -1.035,
  },
];
export const destinations = [...spots, ...roomViews];
