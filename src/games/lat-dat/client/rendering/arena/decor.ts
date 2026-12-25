import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitInstances, kitMaterial, merged, placed, plain, transform, type Kit, type KitPiece, type Spot } from "../assets/kit";
import { seeded } from "../../../logic/levels/seeded";
import { decorLayout } from "../../../logic/levels/scenery";
import { SCENERY } from "./palette";

/**
 * Scenery from the kit, kept off the lane: pebbles and boulders, standing
 * stones and broken walls, barrels and sacks by the start, a small watchtower on the spawn
 * island, and rocky islets bobbing in the cloud sea far from the path.
 * `density` (0–1) thins only the distant islets on low quality.
 */
export function buildDecor(level: Level, kit: Kit, density = 1) {
  const group = new T.Group();
  const rand = seeded(97);
  // Instanced and plain meshes compile to different programs. Sharing one material would make
  // Three look the program up again on every switch, every frame.
  const material = kitMaterial(), isletMaterial = kitMaterial();
  const lists = decorLayout(level);
  for (const [name, spots] of Object.entries(lists) as [KitPiece, Spot[]][]) {
    group.add(kitInstances(kit, name, spots, material, name !== "pebble"));
  }

  // Islets far from the path, only scenery: a lawn disc, a hanging cliff and maybe a tree.
  const islets: { mesh: T.Mesh; base: number; phase: number }[] = [];
  const count = Math.max(3, Math.round(8 * density));
  const lawn = new T.CylinderGeometry(0.5, 0.5, 0.3, 12).translate(0, -0.15, 0);
  const plants: KitPiece[] = ["tree_0", "pine_0", "tree_1"];
  for (let i = 0; i < count; i++) {
    const size = 3 + rand() * 4;
    const parts = [
      placed(kit, `cliff_${i % 4}` as KitPiece, transform(0, -0.25, 0, rand() * 6.28, size, size * 0.9, size)),
      plain(lawn, SCENERY.lawn).applyMatrix4(transform(0, 0, 0, 0, size, 1, size)),
    ];
    if (rand() > 0.3) parts.push(placed(kit, plants[i % 3], transform((rand() - 0.5) * size * 0.3, 0, (rand() - 0.5) * size * 0.3, rand() * 6.28, 0.8 + rand() * 0.4)));
    const geometry = merged(parts);
    // Islets sit far outside the shadow camera: no shadow work for them.
    const mesh = new T.Mesh(geometry, isletMaterial);
    const side = i % 2 === 0 ? -1 : 1;
    const base = (level.route? i*59*0.115-8:-4) + rand()*14;
    mesh.position.set(side * ((level.route?58:26) + rand() * 24), base, level.route ? i*59 : -10 + rand() * 80);
    mesh.rotation.y = rand() * Math.PI * 2;
    group.add(mesh);
    islets.push({ mesh, base, phase: rand() * Math.PI * 2 });
  }
  lawn.dispose();

  return {
    group,
    update(time: number) {
      for (const s of islets) s.mesh.position.y = s.base + Math.sin(time * 0.3 + s.phase) * 0.4;
    },
    dispose() {
      material.dispose();
      isletMaterial.dispose();
      for (const child of group.children) {
        if ((child as T.InstancedMesh).isInstancedMesh) (child as T.InstancedMesh).dispose();
        else (child as T.Mesh).geometry.dispose();
      }
    },
  };
}
