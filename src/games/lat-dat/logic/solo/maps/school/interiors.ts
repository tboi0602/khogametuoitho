import { backWall, dais, windows, doorX, point, roomsOf, unionTableX, wings, type Room, type Site } from "./plan";
import type { Fitting } from "./fittings";

export type IndoorKind =
  | "sportsRack"
  | "gymKit"
  | "rostrum"
  | "student"
  | "station"
  | "tea"
  | "model"
  | "master"
  | "cupboard"
  | "keyboard"
  | "conference"
  | "chair"
  | "chemicals"
  | "specimens"
  | "lab"
  | "drums"
  | "trophies"
  | "meetingTable"
  | "printer"
  | "speaker"
  | "computer";

export function roomContents(room: Room) {
  const items: Fitting[] = [];
  const { width, purpose, y } = room;
  const half = width / 2;
  function put(
    kind: Exclude<Fitting["kind"], "garden">,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    turn = 0,
    base = 0,
  ) {
    items.push({ ...point(room, x, z), turn: ((room.turn + turn) % 4) as Site["turn"], kind, w, d, h, y: y + base });
  }
  if (room.wing === "left") for (const x of windows(room, true)) put("bench", x, 2.675, 1.82, 0.55, 0.85);
  function teacherDesk() {
    put("teacher", half - 1.63, -3.68, 0.78, 1.58, 0.82, 0, dais.height);
    put("chair", half - 0.78, -3.68, 0.46, 0.5, 0.94, -1, dais.height);
  }
  switch (purpose) {
    case "administration": {
      put("teacher", -1.9, -1.42, 0.88, 1.92, 0.82);
      put("chair", -1.02, -1.42, 0.46, 0.49, 0.94, 3);
      put("bookcase", 0, -4.36, 1.9, 0.52, 2.3);
      put("table", 1.65, -1.38, 2.4, 1.74, 0.79);
      put("cupboard", half - 1.15, -4.22, 1.5, 0.88, 2.08, 0);
      break;
    }
    case "office": {
      put("teacher", doorX(room), -3.16, 0.84, 1.9, 0.82, 1);
      put("chair", doorX(room), -4.05, 0.46, 0.49, 0.94);
      put("tea", 0, -1.37, 2.48, 1.1, 0.84);
      for (const side of [-1, 1]) {
        for (const x of [-0.77, 0, 0.77]) put("chair", x, -1.37 + side * 1.04, 0.46, 0.49, 0.94, side === 1 ? 2 : 0);
        put("chair", side * 1.76, -1.37, 0.46, 0.49, 0.94, -side);
      }
      put("cupboard", half - 0.6, -3.14, 1.78, 0.9, 2.08, 3);
      break;
    }
    case "library":
      for (const side of [-1, 1]) {
        for (const z of [-3.52, -1.56, 0.41]) put("bookcase", side * 7.54, z, 1.85, 0.49, 2.38, -side);
      }
      for (const x of [-4, -2, 0, 2, 4, 6]) put("bookcase", x, -4.35, 1.86, 0.48, Math.abs(x) === 4 ? 0.86 : 2.38);
      put("cupboard", -6.0, -4.18, 1.52, 0.88, 2.08, 0);
      for (const x of [-3, -1, 1, 3, 5, 6.7]) put("bookcase", x, 1.83, 1.65, 0.44, 0.84, 2);
      put("model", 3.85, -1.35, 2.47, 2.89, 1.55);
      put("conference", -3.3, -1.31, 1.16, 4.05, 0.8, 1);
      for (const side of [-1, 1])
        for (const x of [-4.8, -3.8, -2.8, -1.8])
          put("chair", x, -1.31 + side * 1.07, 0.46, 0.49, 0.94, side === 1 ? 2 : 0);
      break;
    case "equipment":
      for (const z of [-4.68, -1.72]) put("sportsRack", -half + 0.55, z, 2.63, 0.7, 2, 1);
      put("sportsRack", 0, backWall(room) + 0.55, 3.42, 0.67, 0.87);
      put("gymKit", half - 0.67, -2.42, 4.95, 0.96, 2, 3);
      put("cupboard", half - 0.56, 0.96, 1.36, 0.88, 2.08, 3);
      break;
    case "music":
      put("rostrum", half - 0.68, -2.05, 7.94, 1.08, 2.34, 3);
      put("keyboard", half - 2.14, -5.12, 1.54, 0.56, 1.14, 1);
      for (const z of [-3.73, 0.18]) for (let i = 0; i < 8; i++) put("student", 2.29 - i * 0.992, z, 0.85, 1.54, 0.78);
      put("cupboard", -half + 0.56, -5.52, 1.44, 0.88, 2.08, 1);
      break;
    case "council":
      put("conference", 0, -1.78, 1.42, 5.1, 0.8, 1);
      put("cupboard", -0.96, 1.66, 1.35, 0.86, 2.08, 2);
      for (const side of [-1, 1]) {
        for (let j = -2; j <= 2; j++) put("chair", j * 0.97, -1.78 + side * 1.16, 0.46, 0.49, 0.94, side === 1 ? 2 : 0);
        put("chair", side * 2.97, -1.78, 0.46, 0.49, 0.94, -side);
      }
      break;
    case "union": {
      const back = backWall(room);
      // Quarter turn to the left. The computer return now follows the entrance wall.
      const joint = 1.12,
        edge = 2.095,
        depth = 0.72,
        length = 2.74;
      put("printer", joint + depth / 2, edge - length / 2, length, depth, 1.1, 1);
      put("computer", joint + depth + 0.52, edge - depth / 2, depth, 1.04, 1.23, 1);
      put("speaker", doorX(room) - 1.41, 1.77, 0.55, 0.48, 1.5, 2);
      put("chair", 2.36, 0.89, 0.46, 0.49, 0.94);
      put("meetingTable", unionTableX, back + 1.76, 1.12, 2.34, 0.8);
      for (const s of [-1, 1])
        for (const offset of [1.19, 2.33]) put("chair", unionTableX + s * 1.02, back + offset, 0.46, 0.49, 0.94, -s);
      put("drums", half - 0.5, back + 1.66, 2.78, 0.74, 2.07, 3);
      put("trophies", half - 0.5, back + 4.33, 2.01, 0.62, 2.07, 3);
      break;
    }
    case "computing":
      put("master", -half + 1.62, -3.76, 0.85, 1.6, 1.49, 2, dais.height);
      put("chair", -half + 0.78, -3.76, 0.46, 0.5, 0.94, 1, dais.height);
      for (const z of [-4.95, -3.28, -0.49, 1.21]) {
        for (let i = 0; i < 11; i++) put("station", -half + 5.32 + i * 1.6, z, 1.17, 0.94, 1.38, 2);
      }
      break;
    case "biology":
    case "chemistry":
      put(purpose === "biology" ? "specimens" : "chemicals", -half + 0.5, -1.39, 4.42, 0.72, 2.22, 1);
      put("cupboard", -half + 0.56, -5.18, 1.42, 0.88, 2.08, 1);
      teacherDesk();
      for (const side of [-1, 1])
        for (let j = -1; j <= 1; j++)
          put("lab", j * 1.73 - 0.44, -1.88 + side * 1.53, 1.7, 1.19, 0.85, side === 1 ? 0 : 2);
      break;
    case "class":
      teacherDesk();
      // Keep a clear cross-aisle in line with the door. Allow space behind the last seat.
      for (const z of [-3.48, 0.07]) {
        const first = half - 5.12,
          last = -half + 1.12;
        const count = 1 + Math.floor((first - last) / 1.06);
        for (let i = 0; i < count; i++) put("student", first - (i * (first - last)) / (count - 1), z, 0.85, 1.54, 0.78);
      }
      break;
  }
  return items;
}

export function interiors() {
  return wings.flatMap((wing) => roomsOf(wing).flatMap(roomContents));
}
