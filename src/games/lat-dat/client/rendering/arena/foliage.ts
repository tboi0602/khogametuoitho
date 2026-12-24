import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitInstances, kitMaterial, type Kit, type KitPiece, type Spot } from "../assets/kit";
import { seeded } from "./noise";
import { blocked } from "./placement";

/**
 * Visual-only greenery on the islands from the kit: round and tall broadleaf trees, pines,
 * bushes and grass tufts, kept off the lane. One instanced mesh per piece.
 */
export function buildFoliage(level: Level, kit: Kit) {
  const group = new T.Group();
  const rand = seeded(42);
  const material = kitMaterial();
  const lists: Record<"tree_0" | "tree_1" | "pine_0" | "bush_0" | "tuft", Spot[]> = { tree_0: [], tree_1: [], pine_0: [], bush_0: [], tuft: [] };

  for (const block of level.blocks) {
    if (block.tone !== "grass") continue;
    const [bx, by, bz] = block.at;
    const [w, h, d] = block.size;
    const top = by + h / 2;
    const scatter = (count: number, pick: () => keyof typeof lists, min: number, max: number, margin: number) => {
      for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
        const x = bx + (rand() - 0.5) * (w - margin * 2);
        const z = bz + (rand() - 0.5) * (d - margin * 2);
        if (blocked(level, x, z)) continue;
        lists[pick()].push({ x, y: top, z, yaw: rand() * Math.PI * 2, scale: min + rand() * (max - min) });
        i++;
      }
    };
    const area = w * d;
    const trees: (keyof typeof lists)[] = ["tree_0", "tree_1", "pine_0"];
    scatter(Math.round(area / 50), () => trees[Math.floor(rand() * trees.length)], 0.7, 1.05, 1);
    scatter(Math.round(area / 18), () => "bush_0", 0.55, 0.95, 0.5);
    scatter(Math.round(area / 2.5), () => "tuft", 0.7, 1.4, 0.2);
  }

  for (const [name, spots] of Object.entries(lists) as [KitPiece, Spot[]][]) {
    // Tufts are tiny and many: they receive shadows but skip the shadow pass.
    group.add(kitInstances(kit, name, spots, material, name !== "tuft"));
  }
  return { group, dispose: () => { material.dispose(); group.children.forEach((m) => (m as T.InstancedMesh).dispose()); } };
}
