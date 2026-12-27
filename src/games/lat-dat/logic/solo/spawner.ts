import { v3 } from "../math";
import type { RigidBody, World } from "../physics";
import type { Arena } from "./maps/arena";
import { armories } from "./maps/armory";
import { supplies } from "./maps/train";
import { items, type ItemKind } from "./items";
import { glassCover } from "./display-case";
import type { Round } from "./round";

export const DISPLAY_HEIGHT = 1.24;
type Rack = { at: ReturnType<typeof v3>; kind: ItemKind | null; glass: RigidBody | null };

function drawFrom(pool: ItemKind[], random: () => number) {
  const bag = new Set<ItemKind>();
  return () => {
    if (!bag.size) for (const k of pool) bag.add(k);
    const options = [...bag];
    let n = random() * options.reduce((sum, k) => sum + items[k].weight, 0);
    const kind = options.find((k) => (n -= items[k].weight) < 0) ?? options[0];
    bag.delete(kind);
    return kind;
  };
}

export function stockRacks(arena: Arena, random: () => number, world: World): Rack[] {
  if (arena.id === "mango-orchard" || arena.id === "museum-heist" || arena.id === "bomb-tag") return [];
  if (arena.id === "coal-express") {
    return supplies.map(({at: [x, y, z], kind}) => ({ at: v3(x, y, z), kind, glass: null }));
  }
  const theme = armories[arena.id];
  const draw = {
    common: drawFrom(theme.common, random),
    advanced: drawFrom(theme.advanced, random),
    rare: drawFrom(theme.rare, random),
  };
  return arena.drops.map(({ at: [x, y, z], locked, tier }) => ({
    at: v3(x, y + DISPLAY_HEIGHT, z),
    kind: draw[tier](),
    glass: locked ? glassCover(world, v3(x, y, z)) : null,
  }));
}

export function removeLostWeapons(r: Round, killY: number) {
  for (let i = r.weapons.length - 1; i >= 0; i--) {
    const w = r.weapons[i];
    if (w.owner || w.body.translation().y >= killY) continue;
    r.world.removeRigidBody(w.body);
    r.weapons.splice(i, 1);
  }
}
