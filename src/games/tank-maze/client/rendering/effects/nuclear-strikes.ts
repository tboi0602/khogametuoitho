import type { NuclearStrike, TankMazeView } from "../../../logic/types";
import { NUCLEAR_BLAST_RADIUS, NUCLEAR_CORE_RADIUS } from "../../../logic/special-weapons";
import { NUCLEAR_DROP_COUNT, NUCLEAR_DROP_INTERVAL } from "../../../logic/nuclear-strikes";

function drawBomb(context: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha: number) {
  context.save(); context.translate(x, y); context.globalAlpha = alpha;
  context.fillStyle = "rgba(20, 24, 28, .22)"; context.beginPath(); context.ellipse(0, 9 * scale, 10 * scale, 4 * scale, 0, 0, Math.PI * 2); context.fill();
  context.fillStyle = "#20262d"; context.strokeStyle = "#f59e0b"; context.lineWidth = 1.5 * scale;
  context.beginPath(); context.moveTo(-7 * scale, -8 * scale); context.lineTo(7 * scale, -8 * scale); context.lineTo(9 * scale, 6 * scale); context.lineTo(0, 12 * scale); context.lineTo(-9 * scale, 6 * scale); context.closePath(); context.fill(); context.stroke();
  context.fillStyle = "#f97316"; context.beginPath(); context.arc(0, -2 * scale, 3 * scale, 0, Math.PI * 2); context.fill();
  context.strokeStyle = "#9ca3af"; context.lineWidth = 1.2 * scale; context.beginPath(); context.moveTo(-5 * scale, -9 * scale); context.lineTo(-8 * scale, -14 * scale); context.moveTo(5 * scale, -9 * scale); context.lineTo(8 * scale, -14 * scale); context.stroke();
  context.restore();
}

function drawStrike(context: CanvasRenderingContext2D, view: TankMazeView, strike: NuclearStrike) {
  for (let index = strike.dropIndex; index < NUCLEAR_DROP_COUNT; index += 1) {
    const point = strike.points[index] ?? { x: strike.x, y: strike.y };
    const isNext = index === strike.dropIndex;
    const pulse = .72 + Math.sin(strike.age * 12 + index) * .18;
    context.save(); context.globalAlpha = isNext ? pulse : .28;
    context.fillStyle = isNext ? "rgba(239,68,68,.18)" : "rgba(245,158,11,.08)";
    context.strokeStyle = isNext ? "#ef4444" : "#f59e0b"; context.lineWidth = isNext ? 2 : 1; context.setLineDash(isNext ? [5, 4] : [2, 5]);
    context.beginPath(); context.arc(point.x, point.y, NUCLEAR_BLAST_RADIUS * .45, 0, Math.PI * 2); context.fill(); context.stroke();
    context.setLineDash([]); context.beginPath(); context.arc(point.x, point.y, NUCLEAR_CORE_RADIUS * .55, 0, Math.PI * 2); context.stroke(); context.restore();
  }
  if (strike.dropIndex >= NUCLEAR_DROP_COUNT) return;
  const index = strike.dropIndex;
  const point = strike.points[index] ?? { x: strike.x, y: strike.y };
  const progress = Math.max(0, Math.min(1, (strike.age - (strike.nextDrop - NUCLEAR_DROP_INTERVAL)) / NUCLEAR_DROP_INTERVAL));
  drawBomb(context, point.x, point.y - 110 * (1 - progress), 1.15, .95);
}

export function drawNuclearStrikes(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const strike of view.nuclearStrikes ?? []) drawStrike(context, view, strike);
}
