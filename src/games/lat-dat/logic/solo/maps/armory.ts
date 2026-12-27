import type { Vec } from "../../math";
import type { ArenaId } from "../../mode";
import type { ItemKind } from "../items";

export type Tier = "common" | "advanced" | "rare";
export type Stand = { at: Vec; tier: Tier; locked: boolean; landmark?: string };
export const armories: Record<Exclude<ArenaId, "coal-express" | "mango-orchard" | "museum-heist" | "bomb-tag">, Record<Tier, ItemKind[]>> = {
  "sky-ruins": {
    common: ["pebble", "stick", "dagger", "firecracker"],
    advanced: ["shortsword", "spear", "mace", "cannon"],
    rare: ["longsword", "katana", "doubleAxe", "shield"],
  },
  "floating-construction": {
    common: ["brick", "crate", "broom", "dynamite"],
    advanced: ["pipe", "shovel", "wrench", "bomb"],
    rare: ["hammer", "axe", "mallet", "boulder"],
  },
  "sky-archipelago": {
    common: ["fish", "slipper", "umbrella", "bottleRocket"],
    advanced: ["club", "pin", "pan", "rocket"],
    rare: ["paddle", "trident", "bat", "racket"],
  },
};

// Keep the same supplies when players disconnect. Each potential starting point
// has an open stand. Two have an extra cabinet within throwing distance.
export function starterStands(starts: Vec[]): Stand[] {
  const drops: Stand[] = [];
  starts.forEach(([x, y, z], i) => {
    const length = Math.hypot(x, z);
    const towardCentre = (d: number): Vec => [x - (d * x) / length, y, z - (d * z) / length];
    drops.push({ at: towardCentre(3), tier: "common", locked: false });
    if (i < 2) drops.push({ at: towardCentre(6.8), tier: "advanced", locked: true });
  });
  return drops;
}
