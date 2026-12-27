import * as T from "three";
import { JOURNEY, TRACK_SPEED } from "../../../../logic/solo/maps/train";
import { solidShapes, type Shapes } from "../../solid-shapes";

const span = 144;
const pine = (s: Shapes, x: number, y: number, z: number, h: number) => {
  s.box("#895339", h * 0.081, h * 0.5, h * 0.081, x, y + h * 0.25, z);
  for (let k = 0; k < 2; k++)
    s.add(new T.ConeGeometry(h * (0.29 - k * 0.061), h * 0.71, 7), k ? "#53a784" : "#307d70", x, y + (0.53 + 0.28 * k) * h, z);
};

function landscape() {
  const s = solidShapes();
  const half = span / 2;
  s.box("#5ab6c8", 330, 1, span, 0, -9.6, 0);
  s.box("#57606c", 7.1, 0.55, span, 0, -2.95, 0);
  for (let z = -half; z < half; z += 1.5)
    s.box("#7b564a", 7.82, 0.25, 0.41, 0, -2.56, z);
  for (const side of [-1,1]) {
    s.box("#aeb6b7", 0.24, 0.21, span, side * 2.78, -2.36, 0);
    s.box("#863e36", 0.28, 0.87, span, side * 3.53, -3.02, 0);
    for (let i = 0; i < 8; i++) {
      const z = -half + i * 18;
      s.box("#ad6956", 1.42, 7, 2.23, side * 2.9, -6.9, z);
      s.box("#e1c8a5", 1.66, 0.62, 2.57, side * 2.9, -4.14, z);
      const x = side * (27 + 4.66 * Math.cos(i * 4 + side));
      s.add(new T.IcosahedronGeometry(1, 1).scale(15, 8, 17), h => h > 3 ? "#a6c86f" : "#b69471", x, -9.4, z);
      for (let k = 0; k < 4; k++) pine(s, x + 5 * Math.cos(k * 5 + i), -3.6, z + 5 * Math.sin(k + i), 4 + ((i * 7 + k) % 5));
      if (i % 3 === 0) {
        const px = x - side * 5;
        s.box("#fbdfae", 4, 3, 4, px, -0.45, z);
        s.add(new T.ConeGeometry(3.8, 2.8, 4).rotateY(Math.PI / 4), "#ca5452", px, 2.34, z);
        s.box("#397485", 0.13, 1.2, 1.3, px - side * 2, 0.11, z);
      }
      if (i % 2 === 0) {
        const h = 26 + 13 * Math.sin(i * 4 + side);
        s.add(new T.ConeGeometry(34, h, 7), y => y > h * 0.24 ? "#fbf3e2" : "#749e9c", side * (52 + i * 3), h / 2 - 9, z);
      }
      if (i % 2 === (side === 1 ? 1 : 0)) {
        s.box("#3d5056", 0.33, 11.6, 0.33, side * 9, -3.31, z);
        s.box("#e48a49", 1.88, 0.26, 0.38, side * 9, 2.33, z);
        s.box("#ffda81", 0.55, 0.7, 0.55, side * 8.36, 1.9, z);
      }
    }
  }
  const mesh = s.mesh();
  mesh.castShadow = false;
  return mesh;
}

function station() {
  const s = solidShapes();
  for (const side of [-1, 1]) {
    s.box("#b12c36", 0.75, 16, 0.82, side * 7.1, 1);
    s.box("#edb836", 1, 0.67, 1, side * 7.1, 7.09);
    s.box("#e7b579", 6, 9, 38, side * 10, -5.44);
    for (let i = 0; i < 6; i++) {
      s.box("#44555e", 0.3, 5, 0.3, side * 11.7, 1.2, i * 6.3 - 16);
      s.box("#f9dfa0", 0.5, 0.5, 0.5, side * 11.7, 3.6, i * 6.3 - 16);
    }
    s.box("#cc5341", 6.3, 0.39, 38, side * 10.6, 4.21);
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 24; i++)
    s.box((i+j)%2 ? "#fffcde" : "#223453", 0.6, 0.6, 0.31, (i-11.5)*0.6, 7.52 + j*0.6);
  return s.mesh();
}

export function railValley(group: T.Group, duration = JOURNEY) {
  const tile = landscape(), finish = station();
  const tiles = [tile, tile.clone(), tile.clone(), tile.clone(), tile.clone()];
  group.add(...tiles, finish);
  return (time: number) => {
    const offset = (time * TRACK_SPEED) % span;
    tiles.forEach((mesh, i) => { mesh.position.z = (i - 2) * span - offset; });
    finish.position.z = (duration - time) * TRACK_SPEED;
    finish.visible = finish.position.z < 300;
  };
}
