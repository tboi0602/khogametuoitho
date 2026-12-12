import { height, width } from "./arena";
import { getArena } from "./arenas";
import { effect, hit, moveBody } from "./forces";
import { traceFighter } from "./hit-volumes";
import type { Fighter, Position, World } from "./model";

export function stepItems(world: World, dt: number) {
  const { platforms } = getArena(world.arenaId);
  for (const item of world.items) {
    const x = item.x;
    const y = item.y;
    item.vy += dt * 950 * world.settings.gravity / 100;
    if (item.pickupLock) item.pickupLock = Math.max(0, item.pickupLock - dt);
    item.thrown = Math.max(0, item.thrown - dt);
    const impactSpeed = item.vy;
    const landed = moveBody(item, dt, item.weapon ? 10 : 18, platforms, item.weapon !== null);
    if (item.thrown > 0) {
      let first: { fighter: Fighter; at: Position; time: number } | undefined;
      for (const fighter of world.fighters) {
        if (!fighter.hp || fighter.player.id === item.owner) continue;
        const contact = traceFighter({ x, y }, item, item.weapon ? 10 : 18, fighter);
        if (contact && (!first || contact.time < first.time)) first = { ...contact, fighter };
      }
      if (first) {
        const speed = Math.hypot(item.vx, impactSpeed) || 1;
        const power = 158 + Math.min(132, speed * 0.18);
        hit(world, first.fighter, item.vx / speed, impactSpeed / speed, power, item.weapon ? 22 : 34,
          { ...first.at, weapon: item.weapon });
        item.x = first.at.x;
        item.y = first.at.y;
        item.vx *= -0.25;
        item.vy = -125;
        item.thrown = 0;
      } else if (landed) {
        if (impactSpeed > 200) effect(world, item.x, item.y + 10, "#e8ad72", { kind: "hit", dx: 0, dy: -1, strong: !item.weapon });
        item.vy = -Math.max(0, (impactSpeed - 95) * 0.28);
        item.vx *= 0.70;
        if (!item.weapon || Math.hypot(item.vx, item.vy) < 170) item.thrown = 0;
      }
    } else if (landed) {
      item.vx *= Math.exp(-10 * dt);
      if (Math.abs(item.vx) < 4) item.vx = 0;
    }
  }
  world.items = world.items.filter(item => item.y < height + 120 && Math.abs(item.x - width / 2) < width);
}
