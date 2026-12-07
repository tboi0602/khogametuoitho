import type { TankMazeView } from "../../../logic/types";
import { tankIdentity } from "../characters/tank/identity";
import { DEATH_RAY_FLASH_SECONDS, LASER_FLASH_SECONDS } from "../../../logic/laser";

export function drawBeams(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const beam of view.lasers ?? []) {
    context.save();
    context.globalAlpha = Math.max(0, 1 - beam.age / (beam.kind === "deathray" ? DEATH_RAY_FLASH_SECONDS : LASER_FLASH_SECONDS));
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    beam.points.forEach((point, index) => { if (index === 0) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y); });
    context.strokeStyle = "#ddd"; context.lineWidth = beam.kind === "deathray" ? 18 : 9; context.stroke();
    context.strokeStyle = tankIdentity(view.tanks.find((tank) => tank.playerId === beam.ownerId)?.seat ?? 0).color; context.lineWidth = beam.kind === "deathray" ? 11 : 5; context.stroke();
    context.strokeStyle = "#fff"; context.lineWidth = beam.kind === "deathray" ? 5 : 2; context.stroke();
    context.restore();
  }
}
