import * as T from "three";
import { masts, stalls } from "../../../logic/maps/harbor";
import { blossoms, houses, gates } from "../../../logic/maps/village";
import type { Scenery } from "./scenery";

export function valley({ box }: Scenery) {
  for (let i = 0; i < 36; i++) {
    const x = Math.sin(i * 1.75) * 24,
      z = Math.cos(i * 1.75) * 23;
    const h = 3 + ((i * 7) % 10) + i * 0.004;
    box(x, h / 2 - 1, z, 7, h, 7, 0x698ab1, "pixel");
    box(x, h - 1, z, 7.01, 1, 7.01, h > 7 ? 0xffffff : 0x688f50, "pixel");
    box(x, 13 + (i % 5) + i * 0.004, z, 8, 1, 3, 0xffffff);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 13; i++)
      box(
        2 * s + (((i * 7) % 9) - 4) * 0.096,
        1.5 + (((i * 3) % 11) - 5) * 0.08,
        -7.493,
        0.1,
        0.1,
        0.02,
        i % 2 ? 0x80fff1 : 0x32dedd,
      );
    for (let i = 0; i < 28; i++) {
      const x = s * (4 + ((i * 7) % 11)),
        z = ((i * 13) % 19) - 8;
      box(x, 0.18, z, 0.055, 0.36, 0.055, 0x448420);
      box(x, 0.38, z, 0.18, 0.18, 0.17, i % 2 ? 0xffd039 : 0xe53729);
    }
    for (let j = 0; j < 18; j++)
      box(s * (0.5 + (j % 2)), 0.004, j - 10, 1, 0.008, 1, 0xe2b071, "pixel");
  }
  for (const x of [-11, 8]) box(x, 0.005, 4, 5, 0.01, 2, 0x2ba5eb, "pixel");
}
export function port({ box, beam, add }: Scenery) {
  box(0, -0.52, 0, 78, 0.25, 78, 0x149ec4);
  for (let i = 0; i < 145; i++) {
    const a = i * 2.4,
      r = 18 + (i % 18);
    box(
      r * Math.sin(a),
      -0.37,
      r * Math.cos(a),
      0.8 + (i % 3),
      0.04,
      0.14,
      0x7cebd9,
    );
  }
  for (let i = 0; i < 15; i++) {
    const x = 27 * Math.sin(i * 2.4),
      z = 25 * Math.cos(i * 2.4);
    add(new T.CylinderGeometry(1.5, 4, 4 + (i % 6), 7), x, 0, z, 0x398682);
    add(
      new T.SphereGeometry(2.3, 10, 6).scale(1, 0.5, 1),
      x,
      2 + (i % 6) * 0.5,
      z,
      0x80c444,
    );
    add(
      new T.SphereGeometry(2, 12, 8).scale(2.6, 0.55, 1),
      x,
      9 + (i % 4),
      z,
      0xfff9ed,
    );
  }
  for (const x of masts) {
    for (const s of [-1, 1]) {
      beam([x, 7, -10.9], [x + s * 3, 0.72, -9], 0.036, 0x4c3632);
      beam(
        [x - 2.74, 4.77 + s * 1.8, -10.55],
        [x + 2.74, 4.77 + s * 1.8, -10.55],
        0.09,
        0x623124,
      );
      box(x + 2.05 * s, 4.77, -10.49, 0.34, 3.56, 0.02, 0xd9352b);
    }
    // Compass rose on the sail.
    add(new T.TorusGeometry(0.91, 0.07, 6, 40), x, 4.8, -10.44, 0xe58b22);
    for (let i = 0; i < 4; i++)
      add(
        new T.BoxGeometry(
          i % 2 ? 0.16 : 0.27,
          i % 2 ? 1.77 : 2.57,
          0.05,
        ).rotateZ((i * Math.PI) / 4),
        x,
        4.8,
        -10.4,
        i % 2 ? 0xea5427 : 0x14435c,
      );
    add(
      new T.CylinderGeometry(0.3, 0.3, 0.13, 16).rotateX(Math.PI / 2),
      x,
      4.8,
      -10.35,
      0xffc231,
    );
    box(x + 0.9, 7.12, -10.8, 1.8, 0.67, 0.066, 0xd42524);
  }
  for (const [x, z] of stalls)
    for (let i = -5; i <= 5; i++) {
      add(
        new T.SphereGeometry(0.19, 8, 6),
        x + i * 0.31,
        1.12,
        z - 1.24,
        i % 3 === 0 ? 0xff5b14 : 0x9acf38,
      );
    }
  for (let j = 0; j < 21; j++) {
    const x = j - 9,
      y = 5.7 + 0.02 * (j - 10) ** 2;
    beam(
      [x - 1, 5.7 + 0.02 * (j - 11) ** 2, -7.6],
      [x, y, -7.6],
      0.018,
      0x503634,
    );
    add(
      new T.ConeGeometry(0.35, 0.64, 3).rotateZ(Math.PI),
      x - 0.5,
      y - 0.28,
      -7.6,
      [0xf8482c, 0xffbd2a, 0x0e999c][j % 3],
    );
  }
}
export function lanternStreet({ box, add, beam }: Scenery) {
  for (let i = 0; i < 21; i++) {
    const x = 25 * Math.sin(i * 2.4),
      z = 24 * Math.cos(i * 2.4);
    add(new T.ConeGeometry(7, 14 + (i % 8), 10), x, 1, z, 0x735779);
  }
  for (let i = 0; i < 5; i++) {
    const y = 2.5 + i * 2.6;
    box(0, y, -17, 7 - i, 0.99 + 1.5, 5, 0xb42e23);
    box(0, y, -14.48, 6.7 - i, 1.4, 0.08, 0xffbd5c, "paper");
    add(
      new T.CylinderGeometry(3.8 - i * 0.45, 6.8 - i * 0.6, 1.28, 4).rotateY(
        Math.PI / 4,
      ),
      0,
      y + 1.45,
      -17,
      0x303044,
    );
  }
  beam([0, 14, -17], [0, 17, -17], 0.1, 0xcb883f);
  for (let i = 0; i < blossoms.length; i++) {
    const [x, z] = blossoms[i];
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4;
      const dx = Math.cos(a) * 1.13,
        dz = Math.sin(a) * 1.13;
      beam([x, 1.9, z], [x + dx, 3.57, z + dz], 0.074, 0x612a24);
      add(
        new T.SphereGeometry(1.04, 8, 6).scale(1, 0.91, 1),
        x + dx,
        3.62 + (j % 3) * 0.38,
        z + dz,
        [0xff94ae, 0xffb6cc, 0xffd6d6][j % 3],
      );
      box(x + dx * 1.4, 0.008, z + dz * 1.4, 0.11, 0.01, 0.064, 0xff98a7);
    }
  }
  function lantern(x: number, y: number, z: number) {
    add(new T.SphereGeometry(0.24, 12, 8).scale(1, 1.45, 1), x, y, z, 0xff4520);
    for (const s of [-1, 1])
      add(
        new T.CylinderGeometry(0.13, 0.13, 0.08, 10),
        x,
        y + s * 0.31,
        z,
        0x452137,
      );
    beam([x, y - 0.35, z], [x, y - 0.58, z], 0.025, 0xf5ad27);
  }
  for (const [x, z] of houses)
    for (const s of [-1, 1]) lantern(x + s * 1.84, 2.4, z + (z > 5 ? -3 : 3));
  for (const z of gates) {
    for (const s of [-1, 1]) {
      beam([s * 3.64, 4.18, z], [s * 4.22, 4.47, z], 0.142, 0x231c30);
      lantern(s * 1.56, 2.8, z);
      add(
        new T.TorusGeometry(0.19, 0.034, 6, 24),
        0,
        3.59,
        z + 0.24 * s,
        0xffca45,
      );
    }
  }
  for (let i = 0; i < 16; i++)
    box(0, 0.004, i * 1.57 - 12, 3.12, 0.008, 1.52, 0xb59179, "tile");
}
