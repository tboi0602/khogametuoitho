import type { Level } from "./cloud-isle";
import { blocked, TOWER_SPOT } from "./placement";
import { seeded } from "./seeded";

export type Spot = { x: number; y: number; z: number; yaw: number; scale: number };
type RockPiece = "pebble" | "boulder_0" | "boulder_1" | "standing_stone" | "ruin_wall" | "watchtower" | "barrel" | "sack";

// Shared by the physics host and every renderer. Presets must never change solid positions.
export function foliageLayout(level: Level) {
  const rand = seeded(42);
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
    const area = level.route ? Math.min(145,w*d/3) : w*d;
    const trees: (keyof typeof lists)[] = ["tree_0", "tree_1", "pine_0"];
    scatter(Math.round(area / 50), () => trees[Math.floor(rand() * trees.length)], 0.7, 1.05, 1);
    scatter(Math.round(area / 18), () => "bush_0", 0.55, 0.95, 0.5);
    scatter(Math.round(area / 2.5), () => "tuft", 0.7, 1.4, 0.2);
  }
  return lists;
}

export function decorLayout(level: Level) {
  const rand = seeded(97);
  const lists: Partial<Record<RockPiece, Spot[]>> = {};
  const put = (name: RockPiece, x: number, y: number, z: number, scale = 1, yaw = rand() * Math.PI * 2) =>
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
    for (let i = 0; i < (level.route ? 8 : Math.round((w * d) / 7)); i++) {
      const at = free(0.4);
      if (at) put("pebble", at[0], top, at[1], 0.6 + rand() * 1.2);
    }
    for (let i = 0; i < 2; i++) {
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
  if (!level.route && !level.stations.length) {
    const spawn = level.blocks[0];
    const spawnTop = spawn.at[1] + spawn.size[1] / 2;
    put("watchtower", TOWER_SPOT.x, spawnTop, TOWER_SPOT.z, 1, -0.35);
    const stores: [RockPiece, number, number][] = [["barrel", -1.4, 1.1], ["barrel", -1.2, 1.75], ["sack", -0.6, 1.5], ["sack", 1.3, 1.2]];
    for (const [name, dx, dz] of stores) {
      const x = TOWER_SPOT.x + dx * 0.9, z = TOWER_SPOT.z + dz;
      if (Math.abs(x) > 2.6) put(name, x, spawnTop, z, 0.9 + rand() * 0.2);
    }
  }
  return lists;
}
