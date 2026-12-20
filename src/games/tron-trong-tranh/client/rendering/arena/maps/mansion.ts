import * as T from "three";
import type { Scenery } from "../scenery";
import { galleryEnd, mansionSize, mansionWing } from "../../../../logic/maps/mansion";
import { grandPiano } from "../props/piano";

const gold = 0xd8b062;
const wainscot = 0x4a2716;

// Visual-only dressing for the mansion: wainscot, marble hall floor,
// chandeliers, bunting, paintings and laundry lines. Nothing here collides.
// Everything goes through the scenery batches, so it adds no draw calls.
export function mansionDecor(_room: T.Group, props: Scenery) {
  const { box, add, beam, flag, glow } = props;
  const { left, right, front, back, height: h } = mansionSize;
  // Marble inlay over the checker floor of the grand hall.
  box(0, 0.004, -6.2, 13.6, 0.008, 15.4, 0xece4d6, "marble");
  box(0, 0.006, -1.7, 3.2, 0.008, 6.4, 0x8b1f24, "carpet"); // foyer runner
  box(5.4, 0.006, -9.4, 1.6, 0.008, 8.6, 0x8b1f24, "carpet"); // to the stairs
  box(0, 0.006, mansionWing + 2.9, 2.0, 0.008, 5.4, 0x8b1f24, "carpet"); // into the gallery
  // Dark wood wainscot and gold dado rail along the outer walls, standing
  // proud of the wall coverings of the parlour, laundry and back wing.
  const band = (x: number, z: number, w: number, d: number) => {
    box(x, 0.55, z, w, 1.1, d, wainscot, "wood");
    box(x, 1.12, z, w + 0.012, 0.06, d + 0.012, gold, "metal");
  };
  band((left + right) / 2, front + 0.04, right - left, 0.06);
  band((left + right) / 2, back - 0.07, right - left, 0.06);
  band(left + 0.07, (front + back) / 2, 0.06, back - front);
  band(right - 0.07, (front + back) / 2, 0.06, back - front);
  chandelier(0, -6.5, 8);
  chandelier(0, -1.6, 8);
  chandelier(-6, 18, 10);
  chandelier(10, 18, 6);
  // Bunting zig-zagging across the hall ceiling.
  const flags = [0xd94a3a, 0xf2c14e, 0x3d8fd1, 0x4bb36b, 0xf4f1ea];
  for (const z of [-10, -4, 0.8]) {
    for (let i = 0; i < 18; i++) {
      const x = -6.6 + i * 0.78;
      const sag = h - 0.5 - Math.sin((i / 17) * Math.PI) * 0.6;
      flag([x - 0.24, sag, z], [x + 0.24, sag, z], [x, sag - 0.42, z], flags[i % flags.length]);
    }
    beam([-6.9, h - 0.5, z], [6.9, h - 0.5, z], 0.008, 0xf4f1ea);
  }
  // Wall sconces in the wings and along the gallery.
  for (const [x, z, face] of [
    [-15.94, -3, 1], [15.94, -3, -1], [-15.94, 3, 1], [15.94, -11, -1],
    [-15.94, 17, 1], [15.94, 16, -1], [15.94, 21.5, -1],
  ] as const) {
    box(x, 2.1, z, 0.08, 0.3, 0.16, gold, "metal");
    glow([x + face * 0.12, 2.32, z], 0.1);
  }
  const art = [0x3d6e8f, 0xb85b3e, 0x6d8a3c, 0x8c3d6e];
  [[-6.88, -4.4, 1], [6.88, -4.4, -1], [-6.88, 3.8, -1], [6.88, 3.8, 1]].forEach(([x, z], i) => {
    box(x, 2.2, z, 0.06, 1.2, 1.6, gold, "wood");
    box(x + (x < 0 ? 0.04 : -0.04), 2.2, z, 0.02, 1.0, 1.4, art[i], "plaster");
  });
  // Picture lights over the gallery's back wall.
  for (const x of [-13.6, -9.4, -5.6, -1.6, 1.8]) {
    beam([x - 0.4, 3.05, galleryEnd - 0.2], [x + 0.4, 3.05, galleryEnd - 0.2], 0.035, gold, "metal");
    glow([x, 3.0, galleryEnd - 0.24], 0.05);
  }
  grandPiano(props, -4.4, -7.85, -7.02);
  // Laundry: clothes lines with hanging shirts.
  for (const z of [8.4, 10]) {
    beam([8, 2.4, z], [15.8, 2.4, z], 0.01, 0xeeeeee);
    for (let i = 0; i < 6; i++) {
      const c = [0xf4f1ea, 0x6a8fd1, 0xe7b54a, 0xd9675a][i % 4];
      box(8.8 + i * 1.2, 2.05, z, 0.6, 0.7, 0.03, c, "grain");
    }
  }
  // Rug under the parlour sofa.
  box(-12.2, 0.006, 7.2, 5, 0.008, 4, 0x6f2433, "carpet");
  // Bedroom: curtains drawn either side of a painted window.
  box(15.95, 2.3, 18, 0.03, 1.6, 1.8, 0x9fc6e8, "plaster");
  for (const z of [16.8, 19.2]) box(15.9, 2.1, z, 0.06, 2.8, 0.7, 0xffffff, "stripes");
  box(15.92, 3.55, 18, 0.1, 0.08, 3.2, gold, "metal");

  /** Gilt ring of candle bulbs hung from the ceiling. */
  function chandelier(x: number, z: number, n: number) {
    beam([x, h, z], [x, h - 0.9, z], 0.02, gold, "metal");
    add(new T.TorusGeometry(0.62, 0.035, 6, 24).rotateX(Math.PI / 2), x, h - 0.95, z, gold, "metal");
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      glow([x + Math.cos(a) * 0.62, h - 0.86, z + Math.sin(a) * 0.62], 0.07);
    }
  }
}
