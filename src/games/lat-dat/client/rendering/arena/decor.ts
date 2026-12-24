import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitInstances, kitMaterial, merged, placed, plain, transform, type Kit, type KitPiece, type Spot } from "../assets/kit";
import { seeded } from "./noise";
import { blocked, TOWER_SPOT } from "./placement";
import { SCENERY } from "./palette";

/**
 * Visual-only set dressing from the kit, kept off the lane: pebbles and boulders, standing
 * stones and broken walls, barrels and sacks by the start, a small watchtower on the spawn
 * island, and rocky islets bobbing in the cloud sea far from the path.
 * `density` (0–1) thins the scattered pieces on low quality.
 */
export function buildDecor(level: Level, kit: Kit, density = 1) {
  const group = new T.Group();
  const rand = seeded(97);
  const material = kitMaterial();
  const lists: Partial<Record<KitPiece, Spot[]>> = {};
  const put = (name: KitPiece, x: number, y: number, z: number, scale = 1, yaw = rand() * Math.PI * 2) =>
    (lists[name] ??= []).push({ x, y, z, yaw, scale });

  level.blocks.forEach((block, index) => {
    if (block.tone !== "grass") return;
    const [bx, by, bz] = block.at;
    const [w, h, d] = block.size;
    const top = by + h / 2;
    const free = (margin: number, tries = 30) => {
      for (let t = 0; t < tries; t++) {
        const x = bx + (rand() - 0.5) * (w - margin * 2), z = bz + (rand() - 0.5) * (d - margin * 2);
        if (!blocked(level, x, z)) return [x, z] as const;
      }
      return null;
    };
    for (let i = 0; i < Math.round((w * d) / 7 * density); i++) {
      const at = free(0.4);
      if (at) put("pebble", at[0], top, at[1], 0.6 + rand() * 1.2);
    }
    for (let i = 0; i < Math.round(1 + density * 1.5); i++) {
      const at = free(1);
      if (at) put(rand() < 0.5 ? "boulder_0" : "boulder_1", at[0], top, at[1], 0.7 + rand() * 0.7);
    }
    // Every other island gets an old stone: a standing stone or a broken wall at the edge.
    if (index % 2 === 1) {
      const at = free(1.2);
      if (at) put(rand() < 0.5 ? "standing_stone" : "ruin_wall", at[0], top, at[1], 0.85 + rand() * 0.3, Math.PI / 2 + (rand() - 0.5) * 0.6);
    }
  });

  // The spawn island: a watchtower with barrels and sacks at its foot.
  const spawn = level.blocks[0];
  const spawnTop = spawn.at[1] + spawn.size[1] / 2;
  put("watchtower", TOWER_SPOT.x, spawnTop, TOWER_SPOT.z, 1, -0.35);
  const stores: [KitPiece, number, number][] = [["barrel", -1.4, 1.1], ["barrel", -1.2, 1.75], ["sack", -0.6, 1.5], ["sack", 1.3, 1.2]];
  for (const [name, dx, dz] of stores) {
    const x = TOWER_SPOT.x + dx * 0.9, z = TOWER_SPOT.z + dz;
    if (Math.abs(x) > 2.6) put(name, x, spawnTop, z, 0.9 + rand() * 0.2);
  }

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
    const mesh = new T.Mesh(geometry, material);
    const side = i % 2 === 0 ? -1 : 1;
    const base = -4 + rand() * 14;
    mesh.position.set(side * (26 + rand() * 24), base, -10 + rand() * 80);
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
      for (const child of group.children) {
        if ((child as T.InstancedMesh).isInstancedMesh) (child as T.InstancedMesh).dispose();
        else (child as T.Mesh).geometry.dispose();
      }
    },
  };
}
