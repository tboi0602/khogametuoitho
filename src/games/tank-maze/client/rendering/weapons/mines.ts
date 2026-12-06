import type { TankMazeView } from "../../../logic/types";

export function drawMines(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const mine of view.mines ?? []) {
    if (mine.age >= .8 && !mine.triggeredBy) continue;
    context.save();
    context.translate(mine.x, mine.y);
    context.globalAlpha = mine.triggeredBy ? 1 : Math.max(.1, 1 - mine.age / .8);
    context.fillStyle = "#777"; context.strokeStyle = "#333"; context.lineWidth = 1.5;
    context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = mine.triggeredBy ? "#e52222" : "#333";
    context.beginPath(); context.arc(0, 0, 3, 0, Math.PI * 2); context.fill();
    context.restore();
  }
}
