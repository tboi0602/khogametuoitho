import { height, width } from "./arena";
import { getArena } from "./arenas";
import { bodies, effect, hit, radial } from "./forces";
import { distance, type Fighter, type World } from "./model";
import { fireBarrage } from "./projectiles";
import { kitFor } from "./weapon-kit";

export function castSkill(world: World, fighter: Fighter) {
  const kit = kitFor(fighter.weapon);
  const { aimX, aimY } = fighter.input;
  const dx = aimX || aimY ? aimX : fighter.facing;
  const dy = aimY;
  const origin = { x: fighter.x, y: fighter.y - 9 };
  const reach = kit.reach + 42;
  const x = Math.max(35, Math.min(width - 35, origin.x + dx * reach));
  const y = Math.max(30, Math.min(height - 55, origin.y + dy * reach));
  const targets = world.fighters.filter(target => {
    if (!target.hp || target === fighter) return false;
    const tx = target.x - origin.x;
    const ty = target.y - 9 - origin.y;
    const along = tx * dx + ty * dy;
    const across = tx * dy - ty * dx;
    return along >= 0 && along <= reach && Math.abs(across) <= 34;
  }).sort((a, b) => distance(a, fighter) - distance(b, fighter));

  fighter.skillCooldown = kit.cooldown;
  fighter.cooldown = Math.max(fighter.cooldown, 0.25);
  fighter.swing = 0.33;
  const anchored = fighter.input.brace && fighter.grounded;
  fighter.spin -= dx * 3.65 * (anchored ? 0.26 : 1);
  const color = kit.tint;
  effect(world, origin.x, origin.y, color, {
    kind: fighter.weapon === "rocket" ? "muzzle" : fighter.weapon ?? "fist",
    dx, dy, reach, strong: true,
  });

  switch (fighter.weapon) {
    case "hammer":
      fighter.vx -= dx * 555 * (anchored ? 0.62 : 1);
      fighter.vy -= dy * 555 * (anchored ? 0.72 : 1) + 150;
      fighter.grip.speed += (dx < 0 ? -1 : 1) * 10;
      break;
    case "glove":
      fighter.vy = dy > 0.4 ? -760 : fighter.vy - 155;
      fighter.vx += dx * 215;
      break;
    case "magnet":
      for (const body of bodies(world)) {
        if (body !== fighter) radial(body, fighter.x, origin.y, 290, -500);
      }
      for (const target of targets) hit(world, target, dx, dy, 155, 18);
      break;
    case "hook": {
      world.ropes = world.ropes.filter(rope => rope.owner !== fighter.player.id);
      const target = targets[0];
      const anchor = getArena(world.arenaId).platforms.map(platform => ({
        x: Math.max(platform.x, Math.min(platform.x + platform.w, x)), y: platform.y,
      })).sort((a, b) => distance(a, { x, y }) - distance(b, { x, y }))[0];
      const point = target ?? anchor;
      world.ropes.push({ owner: fighter.player.id, target: target?.player.id ?? null, x: point.x, y: point.y, life: 2.45 });
      const gap = distance(fighter, point) || 1;
      const pullX = (point.x - fighter.x) / gap;
      const pullY = (point.y - fighter.y) / gap;
      fighter.vx += pullX * 410;
      fighter.vy += pullY * 410 - 95;
      if (target) hit(world, target, -pullX, -pullY, 105, 15);
      break;
    }
    case "vortex":
      world.vortices = world.vortices.filter(field => distance(field, { x, y }) > 48).slice(-4);
      world.vortices.push({ x, y, life: 2.75, tick: 0.22 });
      break;
    case "portal":
      world.gates = world.gates.filter(gate => gate.owner !== fighter.player.id);
      world.gates.push(
        { owner: fighter.player.id, side: 0, x: origin.x - dx * 72, y: origin.y - dy * 46, dx: -dx, dy: -dy },
        { owner: fighter.player.id, side: 1, x, y, dx, dy },
      );
      break;
    case "gravity":
      for (const target of targets) {
        target.gravityX = dx;
        target.gravityY = Math.abs(dy) > 0.22 ? dy : -0.35;
        target.gravityTime = 1.7;
        hit(world, target, dx, dy, 130, 21);
      }
      break;
    case "chicken":
      fighter.grip.speed += (dx < 0 ? -1 : 1) * 13;
      break;
    case "frost":
      for (const target of world.fighters) {
        const gap = distance(target, fighter);
        if (target === fighter || !target.hp || gap >= 178) continue;
        target.chill = 2.4;
        const angle = Math.atan2(target.y - fighter.y, target.x - fighter.x);
        hit(world, target, Math.cos(angle), Math.sin(angle), 127, 21);
      }
      break;
    case "tesla": {
      const first = targets[0];
      if (!first) break;
      hit(world, first, dx, dy, 137, 20);
      for (const nearby of world.fighters.filter(target =>
        target !== fighter && target.hp && target !== first && distance(target, first) < 152).slice(0, 3)) {
        const gap = distance(nearby, first) || 1;
        const arcX = (nearby.x - first.x) / gap;
        const arcY = (nearby.y - first.y) / gap;
        effect(world, first.x, first.y - 9, color, { kind: "tesla", dx: arcX, dy: arcY, reach: gap, strong: true });
        hit(world, nearby, arcX, arcY, 90, 14);
      }
      break;
    }
    case "rocket":
      fireBarrage(world, fighter);
      fighter.vx -= dx * 184 * (anchored ? 0.55 : 1);
      break;
    case "shield":
      fighter.guard = 1.6;
      for (const body of bodies(world)) {
        if (body !== fighter) radial(body, fighter.x, origin.y, 156, -315);
      }
      break;
    default:
      fighter.vx += dx * 250;
      fighter.vy -= 70;
  }
}
