import type { World } from "../../../logic/model";

export function drawRopes(ctx: CanvasRenderingContext2D, world: World) {
  ctx.save();
  for (const rope of world.ropes) {
    const owner = world.fighters.find(fighter => fighter.player.id === rope.owner);
    if (!owner) continue;
    const x = owner.x;
    const y = owner.y - 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(rope.x, rope.y);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#172338";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "#b4ecf5";
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawDamageLabels(ctx: CanvasRenderingContext2D, world: World) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#20172b";
  for (const flash of world.flashes) {
    if (!flash.damage && flash.kind !== "ko") continue;
    const progress = 1 - flash.life / flash.duration;
    const label = flash.kind === "ko" ? "K.O." : "−" + flash.damage;
    const y = flash.y - 16 - progress * 36;
    ctx.font = flash.kind === "ko" ? "950 33px system-ui" : "900 20px system-ui";
    ctx.globalAlpha = Math.min(1, (1 - progress) * 2.0);
    ctx.fillStyle = flash.kind === "ko" ? "#ff727d" : "#fff0ae";
    ctx.strokeText(label, flash.x, y);
    ctx.fillText(label, flash.x, y);
  }
  ctx.restore();
}
