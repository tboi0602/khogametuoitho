import * as T from "three";
import type { Scenery } from "../scenery";

const lacquer = 0x121112;
const ivory = 0xf4f0e6;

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
  add(slab(0.3, 0.015), x, base, z, lacquer, "marble");
  // Soundboard and strings under the open lid.
  add(slab(0.01, 0, 0.94), x, base + 0.27, z - 0.05, 0xc89a5c, "wood");
  for (let i = 0; i < 7; i++) beam([x - 0.6 + i * 0.16, base + 0.29, z - 0.2], [x - 0.55 + i * 0.1, base + 0.29, z - 1.4 + i * 0.05], 0.004, 0xd8c08a, "metal");
  // Lid hinged on the straight side and propped open on a stick.
  const lid = slab(0.025, 0).translate(0.75, 0, 0).rotateZ(0.5).translate(-0.75, 0, 0);
  add(lid, x, base + 0.31, z, lacquer, "marble");
  beam([x + 0.55, base + 0.3, z - 0.75], [x + 0.55, base + 0.3 + Math.sin(0.5) * 1.3, z - 0.75], 0.012, lacquer, "marble");
  // Legs with brass casters.
  for (const [lx, lz] of [[-0.62, -0.22], [0.6, -0.22], [-0.45, -1.5]]) {
    add(new T.CylinderGeometry(0.06, 0.045, base, 12), x + lx, base / 2, z + lz, lacquer, "marble");
    add(new T.SphereGeometry(0.035, 8, 6), x + lx, 0.035, z + lz, 0xc9a24a, "metal");
  }
  // Keyboard: key bed, cheeks, white keys and the black-key pattern.
  box(x, base + 0.02, z + 0.14, 1.5, 0.1, 0.32, lacquer, "marble");
  for (const s of [-1, 1]) box(x + s * 0.73, base + 0.12, z + 0.14, 0.04, 0.12, 0.32, lacquer, "marble");
  box(x, base + 0.085, z + 0.15, 1.42, 0.03, 0.26, ivory, "plaster");
  for (let k = 0; k < 36; k++) {
    if (![1, 2, 4, 5, 6].includes(k % 7) || k === 35) continue;
    box(x - 0.71 + (k * 1.42) / 36, base + 0.115, z + 0.1, 0.022, 0.03, 0.15, 0x111111, "grain");
  }
  box(x, base + 0.13, z + 0.005, 1.42, 0.06, 0.02, lacquer, "marble"); // fallboard rail
  // Music desk.
  add(new T.BoxGeometry(0.62, 0.3, 0.02).rotateX(-0.25), x, base + 0.45, z - 0.06, lacquer, "marble");
  // Pedal lyre.
  box(x, 0.3, z - 0.1, 0.18, 0.6, 0.05, lacquer, "marble");
  for (const dx of [-0.05, 0, 0.05]) box(x + dx, 0.05, z - 0.02, 0.025, 0.02, 0.1, 0xc9a24a, "metal");
  // Bench with a padded seat.
  box(x, 0.47, bench, 0.9, 0.08, 0.38, lacquer, "marble");
  box(x, 0.52, bench, 0.86, 0.03, 0.34, 0x2b1c1c, "carpet");
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.15, 0.15]) add(new T.CylinderGeometry(0.025, 0.02, 0.43, 8), x + sx, 0.215, bench + sz, lacquer, "marble");
}
