import { getArena, type ArenaId } from "../../../logic/arenas";

export function drawArena(ctx: CanvasRenderingContext2D, arenaId: ArenaId, crane: number) {
  const { crane: anchor, color, platforms } = getArena(arenaId);
  ctx.save();
  const switchX = anchor.x;
  const switchY = anchor.y;
  ctx.strokeStyle = "#e6b36b45";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(switchX, 0);
  ctx.lineTo(switchX, switchY - 12);
  ctx.stroke();
  for (const platform of platforms) {
    const { x, y, w, h } = platform;
    ctx.fillStyle = "#292837";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = "#111622";
    for (let n = 10; n < w - 12; n += 28) {
      ctx.beginPath();
      ctx.moveTo(x + n, y + h - 2);
      ctx.lineTo(x + n + 8, y + 5);
      ctx.lineTo(x + n + 15, y + 5);
      ctx.lineTo(x + n + 7, y + h - 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = crane > 0 ? "#564634" : color;
  ctx.fillRect(switchX - 11, switchY - 12, 22, 21);
  ctx.fillStyle = "#231e22";
  ctx.font = "bold 13px monospace";
  ctx.textAlign = "center";
  ctx.fillText("↓", switchX, switchY + 3);
  ctx.restore();
}
