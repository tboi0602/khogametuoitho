import * as T from "three";
import type { Scenery } from "../scenery";
import { farmSize } from "../../../../logic/maps/farm";

// Indoor country dressing: painted sky, clouds and a hot-air balloon under the
// roof, cow faces and patches and a dirt path.
export function farmDecor(room: T.Group, { box, beam }: Scenery) {
  const { height: h } = farmSize;
  const soft = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.95, emissive: color, emissiveIntensity: 0.55 });
  // Painted sky under the roof: unlit so the high ceiling never goes murky.
  const sky = new T.Mesh(
    new T.PlaneGeometry(farmSize.right - farmSize.left, farmSize.back - farmSize.front),
    new T.MeshBasicMaterial({ color: 0xa9e3f0 }),
  );
  sky.rotation.x = Math.PI / 2;
  sky.position.set(0, h - 0.02, (farmSize.back + farmSize.front) / 2);
  room.add(sky);
  // Clouds: clusters of flattened spheres hanging near the ceiling.
  for (const [x, z, s] of [[-8, -4, 1.2], [6, 4, 1], [-12, 9, 0.9], [2, -9, 1.1], [13, 7, 0.8]]) {
    for (let i = 0; i < 5; i++) {
      const puff = new T.Mesh(new T.SphereGeometry(0.7 * s, 12, 8), soft(0xffffff));
      puff.scale.y = 0.55;
      puff.position.set(x + (i - 2) * 0.75 * s, h - 0.9 + (i % 2) * 0.25, z + ((i * 37) % 5 - 2) * 0.2);
      room.add(puff);
    }
  }
  // Hot-air balloon with a basket.
  const balloon = new T.Group();
  const envelope = new T.Mesh(new T.SphereGeometry(1.1, 16, 12), new T.MeshStandardMaterial({ color: 0xe25b45, roughness: 0.7 }));
  envelope.scale.y = 1.2;
  const stripe = new T.Mesh(new T.CylinderGeometry(1.12, 1.12, 0.4, 16, 1, true), new T.MeshStandardMaterial({ color: 0xf2c14e, side: T.DoubleSide }));
  const basket = new T.Mesh(new T.BoxGeometry(0.5, 0.4, 0.5), new T.MeshStandardMaterial({ color: 0x8a5a36 }));
  basket.position.y = -2;
  balloon.add(envelope, stripe, basket);
  balloon.position.set(-3, h - 2.1, 2);
  room.add(balloon);
  beam([-3.2, h - 3.3, 2], [-3.2, h - 1.8, 2], 0.01, 0x333333);
  // Sun painted on the back wall.
  const sun = new T.Mesh(new T.CircleGeometry(1.4, 24), new T.MeshBasicMaterial({ color: 0xffe37a }));
  sun.position.set(-6, 5.6, farmSize.back - 0.05);
  sun.rotation.y = Math.PI;
  room.add(sun);
  // Cow heads, ears and black patches on the logic bodies.
  for (const [x, z] of [[-12.2, 5.8], [-9.4, 3.4]]) {
    box(x, 1.12, z - 1.37, 0.42, 0.26, 0.1, 0xe7a7a0, "grain");
    for (const s of [-1, 1]) box(x + s * 0.33, 1.42, z - 1.0, 0.18, 0.06, 0.1, 0x2a2a2a, "grain");
    box(x + 0.38, 1.05, z + 0.2, 0.02, 0.45, 0.6, 0x1f1f1f, "grain");
    box(x - 0.38, 1.1, z - 0.4, 0.02, 0.35, 0.5, 0x1f1f1f, "grain");
    box(x, 1.405, z + 0.3, 0.5, 0.02, 0.5, 0x1f1f1f, "grain");
  }
  // Dirt path from the pasture into the barn.
  box(5, 0.004, -3, 3, 0.008, 6, 0x8b6a45, "concrete");
  box(10.6, 0.004, -5.6, 8, 0.008, 2.4, 0x8b6a45, "concrete");
  // Flowers along the fence.
  const petals = [0xf4f1ea, 0xf2c14e, 0xe25b45];
  for (let i = 0; i < 14; i++) box(-1.6 + i * 0.75, 0.15, 5.7, 0.14, 0.12, 0.14, petals[i % 3], "grain");
}
