import { furnishings } from "./furnishings";
import * as T from "three";
import { lodge, hunterSeat } from "../../../logic/forest";
import { shapes } from "../shapes";
export function cabin() {
  const group = new T.Group(),
    wood = shapes(),
    glow = shapes(),
    fire = shapes();
  group.position.set(lodge.x, 0, lodge.z);
  const timber = 0x633320,
    oak = 0x9a502c,
    trim = 0x482123;
  for (let i = 0; i < 16; i++) {
    const y = 0.14 + i * 0.28,
      c = [0xb86e3b, 0x945033, 0x995434, 0xaf6033][i % 4];
    for (const s of [-1, 1]) {
      if (s === 1 && i < 11) {
        for (const edge of [-1, 1])
          wood.box(c, 2.5 * edge, y, 3, 2.6, 0.28, 0.26);
      } else wood.box(c, 0, y, 3 * s, 7.6, 0.28, 0.26);
      wood.box(c, s * 3.6, y, 0, 0.26, 0.28, 6.3);
    }
    wood.box(i % 2 ? oak : 0x884124, -3.38 + i * 0.45, 0, 0, 0.44, 0.12, 6);
  }
  for (const s of [-1, 1]) {
    wood.box(0x44242b, s * 1.92, 5.16, 0, 4.6, 0.25, 7, 0, -s * 0.44);
    for (const z of [-2.74, 2.74])
      wood.box(timber, 3.34 * s, 2, z, 0.32, 4, 0.36);
    wood.box(trim, 3.34 * s, 3.48, 0, 0.24, 0.24, 6);
    for (const z of [-3.18, -2.8]) {
      wood.box(trim, s * 2.17, 1.85, z, 1.6, 1.85, 0.14);
      for (const dx of [-1, 1])
        for (const dy of [-1, 1])
          glow.box(
            0xffcb79,
            s * 2.17 + dx * 0.34,
            1.85 + dy * 0.39,
            z + Math.sign(z + 3) * 0.09,
            0.6,
            0.7,
            0.06,
          );
    }
  }
  wood.box(timber, 0, 3.72, 0, 7.2, 0.22, 6);
  for (let z = -2; z <= 2; z += 2) wood.box(trim, 0, 3.52, z, 7.2, 0.3, 0.25);
  const door = shapes(),
    chair = shapes();
  for (let j = 0; j < 8; j++)
    door.box(j % 2 ? oak : timber, 0.15 + j * 0.3, 1.54, 0, 0.298, 3.08, 0.18);
  for (const y of [0.42, 2.59]) door.box(trim, 1.2, y, 0, 2.4, 0.17, 0.24);
  for (const side of [-1, 1])
    door.gem(0xffc556, 2.09, 1.33, 0.14 * side, 0.2, 0.2, 0.2);
  const panel = door.mesh();
  panel.position.set(-1.2, 0, 3);
  group.rotation.y = Math.PI;
  // Stone hearth and a carved mantel.
  wood.box(0x27151a, 0, 0.8, -2.55, 2, 1.55, 0.24);
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1])
      wood.box(
        [0x79605a, 0x554648, 0x9f7764][(i + 1) % 3],
        s * (i < 4 ? 1.06 : 0.63),
        0.28 + 0.35 * i,
        -2.47,
        i < 4 ? 0.48 : 1.24,
        0.33,
        0.72,
      );
  wood.box(timber, 0, 1.64, -2.4, 2.94, 0.19, 0.98);
  wood.box(0x59413e, 0, 0.16, -2.07, 2.88, 0.24, 1.32);
  for (let i = -3; i <= 3; i++) {
    wood.rod(trim, [i * 0.22, 0.28, -2.4], [-i * 0.17, 0.46, -1.81], 0.1);
    fire.gem(
      i % 2 ? 0xff610e : 0xffc434,
      i * 0.18,
      0.59,
      -2.17,
      0.43,
      0.74 + 0.32 * Math.cos(i * 4),
      0.39,
      0,
      0.23 * i,
    );
    fire.gem(0xffec8b, i * 0.17, 0.51, -1.98, 0.24, 0.43, 0.15);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (0.78 + i * 0.18),
        y = 1.93 + Math.sin(i * 5) * 0.11;
      wood.rod(0xffda95, [x, 1.72, -2.11], [x, y, -2.11], 0.062);
      glow.gem(0xffce50, x, y + 0.08, -2.11, 0.08, 0.18, 0.08);
    }
    // Bench and seated knees.
    wood.box(oak, s * 2.43, 0.67, -1.98, 1.35, 0.14, 0.67);
    for (const k of [-1, 1])
      wood.box(timber, s * 2.43 + k * 0.5, 0.34, -1.98, 0.13, 0.68, 0.51);
    chair.box(0x533634, s * 0.43, 0.59, 1.48, 0.12, 0.85, 1.07);
    chair.box(oak, s * 0.43, 0.99, 1.48, 0.18, 0.08, 1.07);
  }
  chair.box(0x6d2e2c, 0, 0.47, 1.47, 0.99, 0.22, 1);
  chair.box(0x592e23, 0, 0.54, 2.02, 1.03, 0.92, 0.2);
  wood.box(0x812432, 0, 0.08, -0.16, 3.8, 0.025, 2.22);
  for (const s of [-1, 1]) {
    wood.box(0xf6a24f, 0, 0.1, s * 0.92 - 0.16, 3.6, 0.01, 0.065);
    for (let i = -4; i <= 4; i++)
      wood.box(0xe59149, i * 0.39, 0.1, s * 0.73 - 0.16, 0.14, 0.02, 0.14);
  }
  const embers = fire.mesh(),
    windows = glow.mesh();
  embers.material.emissive.setHex(0xff650a);
  windows.material.emissive.setHex(0xffac4b);
  const lamp = new T.PointLight(0xff8b32, 12, 7, 1.6);
  lamp.position.set(0, 1, -1.38);
  const seat = chair.mesh();
  seat.position.z = lodge.z - hunterSeat.z - 1.72;
  const decor = furnishings();
  group.add(decor.group);
  const walls = wood.mesh();
  group.add(panel, seat, walls, windows, embers, lamp);
  return {
    group,
    seat,
    panel,
    walls,
    animate(t: number, open: boolean) {
      decor.animate(t);
      panel.rotation.y += ((open ? -2.94 : 0) - panel.rotation.y) * 0.24;
      lamp.intensity = 12 + Math.sin(t * 15) + Math.cos(t * 9);
      embers.scale.y = 1 + Math.sin(t * 9) * 0.08;
    },
  };
}
