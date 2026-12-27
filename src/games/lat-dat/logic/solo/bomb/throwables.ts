import { qIdentity, v3, type V3, type Vec } from "../../math";
import { RAPIER, type World } from "../../physics";
import { spawnWeapon, type Weapon } from "../handling";
import { items } from "../items";
import type { Fighter, Round } from "../round";
import { hitCooldown } from "../health";
import { stagger } from "../stagger";
import type { BombTagState } from "./state";

export const quarryItems = ["pebble", "coal", "brick", "quarryCrate"] as const;

// Keep a set on both halves of the inner arena even in a late, narrow round.
// Extra supplies are on the side decks and beside the rails, away from the pads.
export function initialThrowables(world: World, b: BombTagState, starts: Vec[]) {
  const edge = b.spec.half;
  const spots: Vec[] = [
    [3.04, 0, 6.51],
    [5.48, 0, -2.47],
    [5.48, 0, 2.47],
    [1.96, 2.8, -1.62],
  ];
  if (b.spec.size !== "small") spots.push([edge - 4.5, 1.62, 1.85], [-edge + 3.1, 0, edge - 6.45]);
  if (b.spec.size === "large") spots.push([8.6, 0, -8.6], [11.6, 0, 12.2]);
  const count = spots.length * 2;
  // Reserve two spare places per side in case someone starts on a pickup.
  spots.push([1.9, 2.8, 1.75], [-3.04, 0, 6.51]);
  const weapons: Weapon[] = [];
  for (const [u, y, v] of spots)
    for (const side of [-1, 1]) {
      if (weapons.length === count) return weapons;
      const x = side * u,
        z = side * v;
      if (
        Math.max(Math.abs(x), Math.abs(z)) > b.currentHalf - 1.1 ||
        starts.some(([u, h, v]) => Math.abs(h - y) < 1.1 && Math.hypot(x - u, z - v) < 1.1)
      )
        continue;
      const kind = quarryItems[weapons.length % quarryItems.length];
      const height = kind === "coal" ? 0.25 : items[kind].size[1] / 2;
      weapons.push(spawnWeapon(world, weapons.length + 1, kind, v3(x, y + height + 0.03, z)));
    }
  return weapons;
}

export function quarryStrike(r: Round, victim: Fighter, w: Weapon, point: V3) {
  const b = r.bombTag;
  if (!b || r.phase !== "fight" || w.owner || !w.source || !w.launched || w.thrownUntil <= r.seconds) return;
  // Spend the throw even against an immune target. The body stays on the floor.
  w.launched = false;
  w.thrownUntil = 0;
  if (!b.stunSeconds || victim.health.immuneUntil > r.seconds) return;
  stagger(r, victim, w.source, b.stunSeconds);
  // Give the target an opportunity to move before another player can stun them.
  victim.health.immuneUntil = victim.health.stunnedUntil + hitCooldown;
  r.hits.push({ key: ++r.hitId, time: r.seconds, target: victim.person.id, point, amount: 0, kick: 3 });
}

// A loose item squeezed through the moving wall can no longer be reached.
// Return that same body to a free patch of the central deck, never duplicate it.
export function recoverThrowables(r: Round, b: BombTagState) {
  for (const w of r.weapons) {
    if (w.owner) continue;
    const pos = w.body.translation();
    if (Math.max(Math.abs(pos.x), Math.abs(pos.z)) <= b.currentHalf + 0.45 && pos.y > -1) continue;
    for (let i = 0; i < 12; i++) {
      const slot = (w.id + i) % 12;
      const x = ((slot % 4) - 1.5) * 1.25,
        z = (Math.floor(slot / 4) - 1) * 2;
      if (r.world.intersectionWithShape(v3(x, 3.61, z), qIdentity(), new RAPIER.Cuboid(0.53, 0.78, 0.53))) continue;
      w.body.setTranslation(v3(x, 3.42, z), true);
      w.body.setRotation(qIdentity(), true);
      w.body.setLinvel(v3(), true);
      w.body.setAngvel(v3(), true);
      w.launched = false;
      w.thrownUntil = 0;
      w.source = "";
      w.touching.clear();
      break;
    }
  }
}
