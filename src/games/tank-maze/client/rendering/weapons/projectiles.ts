import type { TankMazeView } from "../../../logic/types";
import { tankIdentity } from "../characters/tank/identity";

export function drawProjectiles(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const bullet of view.bullets) {
    context.save();
    context.translate(bullet.x, bullet.y);
    context.rotate(Math.atan2(bullet.vy, bullet.vx));
    const color = tankIdentity(view.tanks.find((tank) => tank.playerId === bullet.ownerId)?.seat ?? 0).color;
    if (bullet.kind === "teleport") {
      context.fillStyle = "#7c4dff"; context.strokeStyle = "#ddd0ff"; context.lineWidth = 1;
      context.beginPath(); context.moveTo(7, 0); context.lineTo(-5, -4); context.lineTo(-3, 0); context.lineTo(-5, 4); context.closePath(); context.fill(); context.stroke();
    } else if (bullet.kind === "cloaked") {
      const phase = bullet.age % 1.1;
      context.globalAlpha = phase < .22 ? 1 : 0;
      context.fillStyle = "#38bdf8"; context.shadowColor = "#38bdf8"; context.shadowBlur = 8;
      context.beginPath(); context.arc(0, 0, 5, 0, Math.PI * 2); context.fill();
    } else if (bullet.kind === "ricochet") {
      context.fillStyle = "#f59e0b"; context.strokeStyle = "#fff2b2"; context.lineWidth = 1;
      context.beginPath(); context.moveTo(7, 0); context.lineTo(0, -5); context.lineTo(-7, 0); context.lineTo(0, 5); context.closePath(); context.fill(); context.stroke();
    } else if (bullet.fragment) {
      if (!bullet.stopped) context.rotate(bullet.age * ((bullet.id % 2 ? 1 : -1) * (5 + bullet.id % 7)));
      context.scale(.75 + bullet.id % 5 * .12, .7 + bullet.id % 3 * .2);
      context.fillStyle = "#272727";
      context.beginPath(); context.moveTo(4, 0); context.lineTo(-3, -2.5); context.lineTo(-2, 3); context.closePath(); context.fill();
      context.strokeStyle = bullet.stopped ? "#efac53" : "#8b8174"; context.lineWidth = .7; context.stroke();
    } else if (bullet.kind === "frag") {
      context.fillStyle = "#252525"; context.strokeStyle = "#777"; context.lineWidth = 1;
      context.beginPath(); context.arc(0, 0, 6.5, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = "#b4b4b4"; context.beginPath(); context.arc(-2, -2, 1.7, 0, Math.PI * 2); context.fill();
    } else if (bullet.kind === "homing") {
      context.fillStyle = "#e68522";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-19, 0); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#414b55";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-12, -8); context.lineTo(-11, 8); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#f7f7ee"; context.strokeStyle = color; context.lineWidth = 2;
      context.beginPath(); context.moveTo(11, 0); context.quadraticCurveTo(4, -7, -8, -4); context.lineTo(-8, 4); context.quadraticCurveTo(4, 7, 11, 0); context.fill(); context.stroke();
      context.fillStyle = color; context.fillRect(0, -4, 3, 8);
    } else {
      context.fillStyle = "#252525";
      context.beginPath(); context.arc(0, 0, bullet.kind === "gatling" ? 2.5 : bullet.kind === "shotgun" ? 2.8 : 4, 0, Math.PI * 2); context.fill();
      context.fillStyle = "#888";
      context.beginPath(); context.arc(-1, -1, 1, 0, Math.PI * 2); context.fill();
    }
    context.restore();
  }
}
