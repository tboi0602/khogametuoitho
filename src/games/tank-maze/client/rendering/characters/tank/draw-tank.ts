import type { TankMazeView } from "../../../../logic/types";
import { SEAT_COLORS } from "@/core/room/room";
import { traceDeathRay, traceLaser } from "../../../../logic/laser";
import { drawTankAppearance } from "./appearance";
import { drawMuzzleFlash } from "./sprites";
import { isTankCharacter } from "./characters";
import { NUCLEAR_BLAST_RADIUS, NUCLEAR_CORE_RADIUS } from "../../../../logic/special-weapons";
import { drawGear2Effect } from "../../effects/gear2";
import { drawSanjiFire } from "../../effects/sanji";
import { drawZoroAura } from "../../effects/zoro";

export function drawTanks(context: CanvasRenderingContext2D, view: TankMazeView) {
  const { maze } = view;
  for (const tank of view.tanks) {
    if (!tank.alive) continue;
    if (tank.weapon === "deathray" && tank.charge > 0) {
      const guide = traceDeathRay(tank, maze, view.tanks);
      context.save();
      context.strokeStyle = SEAT_COLORS[tank.seat]; context.lineWidth = 1;
      context.globalAlpha = .35 + (2 - tank.charge) * .2;
      context.setLineDash([2, 5]);
      context.beginPath(); context.moveTo(guide.points[0].x, guide.points[0].y); context.lineTo(guide.points[1].x, guide.points[1].y); context.stroke();
      context.fillStyle = SEAT_COLORS[tank.seat];
      context.beginPath(); context.arc(guide.points[0].x, guide.points[0].y, 3 + (2 - tank.charge) * 4, 0, Math.PI * 2); context.fill();
      context.restore();
    }
    if (tank.alive && tank.weapon === "laser") {
      const guide = traceLaser(tank, maze, view.tanks);
      context.save();
      context.strokeStyle = SEAT_COLORS[tank.seat];
      context.lineWidth = 1.5;
      context.setLineDash([4, 6]);
      context.beginPath();
      guide.points.forEach((point, index) => { if (index === 0) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y); });
      context.stroke();
      context.restore();
    }
    if (tank.alive && tank.weapon === "nuclear" && tank.nuclearTarget) {
      context.save();
      context.globalAlpha = tank.charge > 0 ? .8 : .55 + Math.sin(performance.now() * .01) * .2;
      context.strokeStyle = "#ef4444"; context.fillStyle = "#ef444433"; context.lineWidth = 2;
      context.setLineDash([5, 4]);
      context.beginPath(); context.arc(tank.nuclearTarget.x, tank.nuclearTarget.y, NUCLEAR_BLAST_RADIUS, 0, Math.PI * 2); context.stroke(); context.fill();
      context.setLineDash([]); context.lineWidth = 1.5; context.beginPath(); context.arc(tank.nuclearTarget.x, tank.nuclearTarget.y, NUCLEAR_CORE_RADIUS, 0, Math.PI * 2); context.stroke();
      context.beginPath(); context.arc(tank.nuclearTarget.x, tank.nuclearTarget.y, 8, 0, Math.PI * 2); context.stroke();
      context.restore();
    }
    drawGear2Effect(context, tank);
    drawSanjiFire(context, tank);
    drawZoroAura(context, tank);
    context.save();
    context.translate(tank.x, tank.y);
    context.rotate(tank.angle);
    context.globalAlpha = tank.alive ? 1 : .16;
    const color = SEAT_COLORS[tank.seat % SEAT_COLORS.length];
    const character = isTankCharacter(tank.character) ? tank.character : (tank.seat % 2 === 1 ? "red" : "green");
    drawTankAppearance(context, color, tank.weapon, character);
    const firedRecently = view.bullets.some((bullet) => bullet.ownerId === tank.playerId && bullet.age < .1);
    if (firedRecently) {
      context.translate(21, 0);
      context.globalAlpha = Math.max(0, 1 - Math.min(1, view.bullets.filter((bullet) => bullet.ownerId === tank.playerId).reduce((age, bullet) => Math.min(age, bullet.age), .1) / .1));
      drawMuzzleFlash(context, tank.weapon === "shotgun" ? 50 : 40);
    }
    context.restore();
  }
}
