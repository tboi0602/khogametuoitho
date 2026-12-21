import * as T from "three";
import type { Scenery } from "../scenery";
import { sewerSize, canal, canalEnd } from "../../../../logic/maps/sewer";

// Sewer dressing: shallow canal water, brick vault ribs over the canal
// tunnel, ceiling pipes, caged lamps, wet puddles, hazard stripes and graffiti.
export function sewerDecor(room: T.Group, { box, beam, add }: Scenery) {
  const { left, right, front, back, height: h } = sewerSize;
  // Canal water and its kerbs (a few centimetres high: walkable).
  const water = new T.Mesh(
    new T.PlaneGeometry(right - left, canal.width),
    new T.MeshStandardMaterial({ color: 0x3f7f78, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.03, canal.z);
  room.add(water);
  for (const s of [-1, 1]) box(0, 0.025, canal.z + s * (canal.width / 2 + 0.1), right - left, 0.05, 0.2, 0xa9aba2, "concrete");
  box(0, 0.006, canal.z, right - left, 0.004, canal.width, 0x24413c, "concrete");
  // Flattened brick arches spring from each pair of pilasters over the canal.
  const span = (canalEnd - 2) / 2,
    rise = 0.42;
  for (const x of [-14, -8, -2, 4, 10, 16]) {
    const rib = new T.TorusGeometry(span, 0.24, 8, 40, Math.PI).rotateY(Math.PI / 2).scale(1, rise, 1);
    add(rib, x, h - span * rise, (canalEnd + 2) / 2, 0x7d4a37, "brick");
  }
  // Standing water that mirrors the lamps.
  const wet = new T.MeshStandardMaterial({ color: 0x2b2a22, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.6 });
  for (const [x, z, sx, sz] of [[-2.6, -1, 1.4, 0.8], [4.4, 0.6, 0.9, 0.6], [-11, -8.4, 1.6, 0.9], [9.5, -11, 1.2, 0.7], [-6, 10.4, 1.5, 0.6], [12.5, 4.6, 1, 0.8]]) {
    const puddle = new T.Mesh(new T.CircleGeometry(1, 28), wet);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.set(sx, sz, 1);
    puddle.position.set(x, 0.004, z);
    room.add(puddle);
  }
  // Pipes along the ceiling.
  for (const [z, r, c] of [[-11.5, 0.18, 0x5f7f6e], [-1, 0.14, 0x9a5a32], [10.5, 0.2, 0x5f7f6e]] as const)
    beam([left, h - 0.4, z], [right, h - 0.4, z], r, c, "metal");
  for (const x of [-12, 0, 12]) beam([x, h - 0.3, front], [x, h - 0.3, back], 0.1, 0x7b8582, "metal");
  // Caged lamps.
  const glow = new T.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd27a, emissiveIntensity: 1.6 });
  for (const [x, z] of [[-4, -11.5], [8, -11.5], [0, -3], [-12, -3], [12, -3], [-8, 7.4], [6, 7.4]]) {
    const bulb = new T.Mesh(new T.SphereGeometry(0.12, 8, 6), glow);
    bulb.position.set(x, h - 0.65, z);
    room.add(bulb);
    beam([x, h, z], [x, h - 0.55, z], 0.015, 0x333333, "metal");
  }
  // Hazard stripes along the canal edge and on the chamber floor.
  for (let x = left + 0.5; x < right; x += 1.2) box(x, 0.052, canal.z - canal.width / 2 - 0.1, 0.6, 0.002, 0.2, 0xd7a52a, "metal");
  box(0, 0.004, -3, 4, 0.008, 4, 0x4b4d47, "metal"); // drain grate
  // Graffiti tags on the walls.
  const tags = [0xe25b45, 0x3d8fd1, 0x4bb36b, 0xf2c14e];
  [[-3, -5.22], [3, -5.22], [-10, 12.88], [3, 12.88], [14, 12.88]].forEach(([x, z], i) => {
    const tag = new T.Mesh(
      new T.CircleGeometry(0.6, 5),
      new T.MeshBasicMaterial({ color: tags[i % tags.length], side: T.DoubleSide }),
    );
    tag.scale.set(1.8, 0.7, 1);
    tag.position.set(x, 1.6, z);
    room.add(tag);
  });
}
