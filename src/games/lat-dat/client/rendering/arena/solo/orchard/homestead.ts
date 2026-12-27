import * as T from "three";
import type { Shapes } from "../../../solid-shapes";
import { FARMHOUSE } from "../../../../../logic/solo/maps/orchard";
import { FRONT, GATE_CENTERS, GATE_HALF } from "../../../../../logic/solo/maps/orchard-fence";

const wood = "#824430",
  tile = "#cc4827",
  trim = "#ffe39c",
  teal = "#197169";

export function roof(s: Shapes, x: number, y: number, z: number, width: number, depth: number) {
  const angle = 0.46,
    length = depth / 2 / Math.cos(angle);
  for (const side of [-1, 1]) {
    const edge = z + (side * depth) / 4;
    s.add(new T.BoxGeometry(width, 0.19, length).rotateX(side * angle), tile, x, y, edge);
    s.box("#91342a", width, 0.18, 0.18, x, y - length * 0.225, z + (side * depth) / 2);
    for (let i = 0; i <= Math.floor(width / 0.27); i++) {
      s.add(
        new T.CylinderGeometry(0.062, 0.064, length, 6).rotateX(Math.PI / 2 + side * angle),
        i % 4 ? "#e96235" : "#ed7e42",
        x - width / 2 + i * 0.27,
        y + 0.1,
        edge,
      );
    }
  }
  s.box("#8e3025", width + 0.3, 0.24, 0.36, x, y + length * 0.24, z);
}

export function gateways(s: Shapes) {
  for (const x of GATE_CENTERS) {
    const z = FRONT;
    for (const side of [-1, 1]) {
      const u = x + side * GATE_HALF;
      s.box(wood, 0.31, 2.97, 0.41, u, 1.48, z);
      s.box("#bf7750", 0.44, 0.52, 0.51, u, 0.26, z);
      s.box(trim, 0.46, 0.1, 0.55, u, 0.54, z);
      s.box("#edad53", 0.34, 0.12, 0.43, u, 2.49, z);
      s.add(new T.SphereGeometry(0.17, 9, 7).scale(1, 1.28, 1), "#e94e2c", u - side * 0.35, 2.49, z);
      s.box("#ffbc43", 0.047, 0.61, 0.05, u - side * 0.35, 2.47, z);
    }
    s.box(wood, 4.57, 0.25, 0.51, x, 2.87, z);
    s.box("#edb35d", 4.61, 0.05, 0.56, x, 2.75, z);
    roof(s, x, 3.17, z, 4.88, 1.52);
    s.box("#247469", 1.46, 0.43, 0.08, x, 2.82, z + 0.43);
    for (const side of [-1, 1])
      s.add(
        new T.SphereGeometry(0.11, 8, 6).scale(0.67, 1.56, 0.32).rotateZ(-side * 0.78),
        "#a9d65c",
        x + side * 0.22,
        2.87,
        z + 0.49,
      );
    s.add(new T.SphereGeometry(0.15, 10, 8).scale(0.74, 1.08, 0.5).rotateZ(0.29), "#ffc038", x, 2.79, z + 0.54);
  }
}

/** Wide brick drying yard in front of the house, narrowing to the main gate. */
export function courtyard(s: Shapes) {
  const [x, z] = FARMHOUSE;
  const colors = ["#c97043", "#da8451", "#d37c4a", "#e3935c"];
  for (let row = 0; row < 13; row++) {
    const half = row < 7 ? 6 : 2;
    for (let col = -half; col <= half; col++) {
      const tone = Math.abs(row * 5 + col * 3 + row * col) % colors.length;
      s.box(colors[tone], 0.615, 0.04, 0.545, x + col * 0.63, 0.01, z + 4.29 + row * 0.56);
    }
  }
}

export function farmhouse(s: Shapes, x: number, z: number) {
  s.box("#f5b555", 7.8, 3.5, 4.4, x, 1.75, z);
  s.box("#963e30", 8, 0.32, 4.6, x, 0.16, z);
  s.box(trim, 8.1, 0.2, 4.6, x, 3.36, z);
  for (const offset of [-2.55, 0, 2.55]) {
    const y = offset ? 1.67 : 1.32;
    const h = offset ? 1.65 : 2.47;
    s.box(trim, 1.75, h + 0.28, 0.21, x + offset, y, z + 2.21);
    s.box(teal, 1.53, h, 0.2, x + offset, y, z + 2.33);
    s.box("#144747", 0.048, h, 0.1, x + offset, y, z + 2.45);
    for (let i = 0; i < 9; i++) s.box("#369383", 1.42, 0.06, 0.1, x + offset, y + 0.6 - i * 0.15, z + 2.44);
  }
  for (const side of [-1, 1]) {
    for (const u of [1.21, 3.73])
      s.add(new T.CylinderGeometry(0.1, 0.13, 3.51, 9), wood, x + u * side, 1.75, z + 2.56);
    s.add(new T.SphereGeometry(0.3, 10, 8).scale(1, 1.3, 1), "#f33d28", x + side * 1.6, 2.94, z + 2.6);
    s.box("#ffc742", 0.1, 0.24, 0.1, x + side * 1.6, 2.44, z + 2.6);
    s.add(new T.SphereGeometry(0.54, 12, 9).scale(1, 1.18, 1), "#834631", x + side * 3.22, 0.52, z + 2.8);
    s.add(new T.CylinderGeometry(0.34, 0.26, 0.14, 10), "#503127", x + side * 3.22, 1.06, z + 2.8);
  }
  // Raised terracotta veranda, tiled doorstep and green folding shutters.
  s.box("#bc5c41", 8.26, 0.21, 1.4, x, 0.105, z + 2.9);
  s.box("#d99460", 2.98, 0.11, 0.46, x, 0.055, z + 3.79);
  for (let u = -7; u <= 7; u++)
    for (let v = 0; v < 3; v++)
      s.box((u + v) % 2 ? "#d98558" : "#d27749", 0.54, 0.03, 0.45, x + u * 0.55, 0.215, z + 2.43 + v * 0.46);
  for (const side of [-1, 1]) {
    s.box("#25766b", 0.66, 2.1, 0.125, x + side * 0.36, 1.36, z + 2.48);
    for (const h of [0.61, 1.35, 2.08]) {
      s.box("#145b57", 0.54, 0.62, 0.06, x + side * 0.36, h, z + 2.55);
      s.box("#248977", 0.44, 0.5, 0.04, x + side * 0.36, h, z + 2.59);
    }
    s.add(new T.SphereGeometry(0.06, 7, 5), "#ffcb6a", x + side * 0.14, 1.27, z + 2.67);
    s.box("#ffd597", 0.36, 0.17, 0.4, x + side * 1.21, 2.95, z + 2.57);
    s.box("#984d2c", 0.31, 0.46, 0.35, x + side * 1.21, 0.41, z + 2.57);
  }
  s.box("#aa5130", 2.05, 0.39, 0.13, x, 2.91, z + 2.36);
  for (let i = -2; i <= 2; i++) s.box("#ffc464", 0.154, 0.154, 0.06, x + i * 0.36, 2.91, z + 2.46, 0);
  roof(s, x, 4.04, z, 9.15, 6.6);
  s.add(new T.CylinderGeometry(0.042, 0.05, 6.7, 7), "#69432e", x - 3.76, 3.35, z + 3.45);
}
