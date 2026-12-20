import * as T from "three";
import type { Scenery } from "../scenery";

const lacquer = 0x121112;
const ivory = 0xf4f0e6;
const brass = 0xd5a349;

/** Top view of a grand piano case: straight bass side, curved bentside, round tail. */
function outline(scale = 1) {
  const s = new T.Shape();
  s.moveTo(-0.75 * scale, 0);
  s.lineTo(0.75 * scale, 0);
  s.lineTo(0.75 * scale, 0.5 * scale);
  s.bezierCurveTo(0.75 * scale, 0.95 * scale, 0.1 * scale, 0.85 * scale, 0.05 * scale, 1.35 * scale);
  s.quadraticCurveTo(0, 1.78 * scale, -0.42 * scale, 1.78 * scale);
  s.quadraticCurveTo(-0.75 * scale, 1.78 * scale, -0.75 * scale, 1.45 * scale);
  s.closePath();
  return s;
}

/** A slab of the case outline: shape y runs toward the tail (-z). */
function slab(thickness: number, bevel: number, scale = 1) {
  return new T.ExtrudeGeometry(outline(scale), {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 18,
  }).rotateX(-Math.PI / 2);
}

/**
 * Grand piano with the keyboard facing +z: glossy curved case on three legs,
 * a propped lid, music desk, keyboard with black keys, pedal lyre and bench.
 * `x, z` is the centre of the keyboard edge of the case.
 */
export function grandPiano({ add, box, beam }: Scenery, x: number, z: number, bench: number) {
  const base = 0.66;
  add(slab(0.255, 0.012), x, base, z, lacquer, "grain");
  add(slab(0.008, 0), x, base + 0.268, z, brass, "metal");
  add(slab(0.014, 0), x, base + 0.276, z, lacquer, "grain");
  // Soundboard and strings under the open lid.
  add(slab(0.009, 0, 0.92), x, base + 0.29, z - 0.05, 0xac6228, "wood");
  for (let i = 0; i < 25; i++) {
    const t = i / 24;
    beam([x - 0.6 + t * 1.2, 0.966, z - 0.16],
      [x - 0.55 + t * 0.98, 0.966, z - 1.53 + t * 0.91],
      i % 8 === 0 ? 0.012 : 0.003, i % 8 === 0 ? brass : 0xffdf99, "metal");
  }
  // Lid hinged on the straight side and propped open on a stick.
  const lid = slab(0.025, 0).translate(0.75, 0, 0).rotateZ(0.5).translate(-0.75, 0, 0);
  add(lid, x, base + 0.31, z, lacquer, "marble");
  beam([x + 0.68, 0.95, z - 0.45], [x + 0.44, 0.97 + Math.tan(0.5) * 1.19, z - 0.53], 0.016, lacquer);
  // Legs with brass casters.
  for (const [lx, lz] of [[-0.62, -0.22], [0.6, -0.22], [-0.45, -1.5]]) {
    add(new T.CylinderGeometry(0.06, 0.045, base, 12), x + lx, base / 2, z + lz, lacquer, "marble");
    add(new T.SphereGeometry(0.035, 8, 6), x + lx, 0.035, z + lz, 0xc9a24a, "metal");
  }
  // Keyboard: key bed, cheeks, white keys and the black-key pattern.
  box(x, base + 0.02, z + 0.14, 1.5, 0.1, 0.32, lacquer, "marble");
  for (const s of [-1, 1]) box(x + s * 0.73, base + 0.12, z + 0.14, 0.04, 0.12, 0.32, lacquer, "marble");
  const keyWidth = 1.4 / 52;
  for (let k = 0; k < 52; k++) {
    const left = x - 0.7 + k * keyWidth;
    box(left + keyWidth / 2, 0.748, z + 0.16, keyWidth - 0.0018, 0.036, 0.265, ivory, "plaster");
    // A0 to C8, with no accidental after B or E.
    if (k === 51 || k % 7 === 1 || k % 7 === 4) continue;
    box(left + keyWidth, 0.781, z + 0.112, 0.016, 0.03, 0.16, 0x09090b);
  }
  box(x, 0.8, z + 0.016, 1.42, 0.01, 0.02, 0xac1028);
  box(x, 0.85, z + 0.018, 0.19, 0.036, 0.008, brass, "metal");
  // Music desk.
  box(x, 1.085, z + 0.04, 0.64, 0.33, 0.025, lacquer);
  box(x, 0.945, z + 0.06, 0.68, 0.024, 0.09, lacquer);
  for (const side of [-1, 1]) {
    const page = x + side * 0.135;
    box(page, 1.092, z + 0.06, 0.265, 0.27, 0.01, ivory, "plaster");
    for (const y of [1.02, 1.1, 1.18]) {
      for (let line = 0; line < 5; line++)
        box(page, y + line * 0.007, z + 0.066, 0.22, 0.002, 0.001, 0x54483a);
      for (let note = 0; note < 6; note++)
        box(page - 0.09 + note * 0.035, y + ((note * 3 + side + 1) % 5) * 0.007, z + 0.068, 0.012, 0.01, 0.003, lacquer);
    }
  }
  // Pedal lyre.
  box(x, 0.3, z - 0.1, 0.18, 0.6, 0.05, lacquer, "marble");
  for (const dx of [-0.05, 0, 0.05]) box(x + dx, 0.05, z - 0.02, 0.025, 0.02, 0.1, 0xc9a24a, "metal");
  // Bench with a padded seat.
  box(x, 0.47, bench, 0.9, 0.08, 0.38, lacquer, "marble");
  box(x, 0.55, bench, 0.88, 0.1, 0.37, 0x702234, "grain", "sack");
  for (const dx of [-0.3, -0.1, 0.1, 0.3])
    add(new T.SphereGeometry(0.013, 8, 5), x + dx, 0.596, bench, 0x491423);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.15, 0.15]) add(new T.CylinderGeometry(0.025, 0.02, 0.43, 8), x + sx, 0.215, bench + sz, lacquer, "marble");
}
