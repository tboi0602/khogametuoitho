import { idle, type Input, type World } from "./model";
import { mainFloor } from "./arena";

export function practiceInput(world: World): Input {
  const [player, bot] = world.fighters;
  const dx = player.x - bot.x;
  const dy = player.y - bot.y;
  const range = Math.hypot(dx, dy) || 1;
  const elapsed = world.settings.time - world.time;
  const beat = Math.floor(elapsed * 5);
  const left = mainFloor.x + 55;
  const right = mainFloor.x + mainFloor.w - 55;
  const canApproach = bot.x > left && bot.x < right
    || (bot.x <= left && dx > 0) || (bot.x >= right && dx < 0);
  return {
    ...idle,
    aimX: dx / range, aimY: dy / range,
    move: elapsed > 0.7 && canApproach && Math.abs(dx) > 63 ? Math.sign(dx) * 0.55 : 0,
    jump: dy < -60 && Math.abs(dx) < 160 && beat % 5 < 2,
    attack: elapsed > 1.9 && range < 116 && beat % 6 < 2,
    special: elapsed > 7 && range < 90 && beat % 27 === 0,
    use: !bot.weapon && beat % 4 === 0,
    brace: Math.abs(bot.lean) > 0.30 || (range < 130 && beat % 6 < 2),
  };
}
