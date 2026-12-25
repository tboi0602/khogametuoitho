import { piece, type Piece } from "./arena";
import type { Vec } from "../../math";
import type { ArenaId } from "../../mode";
import type { ItemKind } from "../items";

type Armory = { name: string; open: ItemKind[]; rare: ItemKind[] };

export const armories: Record<ArenaId, Armory> = {
  "sky-ruins": {
    name: "Kho binh khí",
    open: ["pebble", "stick", "shortsword", "dagger", "spear", "mace"],
    rare: ["longsword", "katana", "doubleAxe", "shield"],
  },
  "floating-construction": {
    name: "Kho dụng cụ",
    open: ["brick", "crate", "pipe", "shovel", "broom", "wrench"],
    rare: ["hammer", "axe", "mallet", "boulder"],
  },
  "sky-archipelago": {
    name: "Kho bến tàu",
    open: ["fish", "slipper", "umbrella", "club", "pin", "pan"],
    rare: ["paddle", "trident", "bat", "racket"],
  },
};

export type Stand = { at: Vec; locked: boolean };

// A single open pavilion. Keep four entrances clear and the throws short, even on the largest arena.
export function armoryStands(): Stand[] {
  const stands: Stand[] = [];
  for (const side of [-1, 1]) {
    for (const dx of [-2.6, 0, 2.6]) {
      stands.push({ at: [dx, 0, side * 6.4], locked: false }, { at: [side * 6.4, 0, dx], locked: false });
    }
  }
  for (const x of [-2.6, 2.6]) {
    for (const z of [-2.6, 2.6]) stands.push({ at: [x, 0, z], locked: true });
  }
  return stands;
}

export function armoryFrame(): Piece[] {
  const frame: Piece[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-7.2, 7.2]) {
      frame.push(piece("storePost", [side * 7.2, 2.1, z], [0.54, 4.2, 0.54]));
    }
    frame.push(piece("storeBeam", [0, 4.22, side * 7.2], [15.3, 0.56, 1.32]));
    frame.push(piece("storeBeam", [side * 7.2, 4.22, 0], [15.3, 0.56, 1.32], Math.PI / 2));
  }
  return frame;
}
