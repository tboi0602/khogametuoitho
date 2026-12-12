import { rig, type Point } from "../../../../logic/ragdoll";
import type { Fighter } from "../../../../logic/model";

function limb(ctx: CanvasRenderingContext2D, points: Point[], chain: number[], color: string, width: number) {
  for (let index = 1; index < chain.length; index++) {
    const a = points[chain[index - 1]];
    const b = points[chain[index]];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const thick = width - (index - 1) * 1.2;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.roundRect(-3.5, -thick / 2, length + 7, thick, 3);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#101226";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "#fff5da65";
    ctx.fillRect(3, -thick / 2 + 1, Math.max(0, length - 5), 1.4);
    ctx.restore();
  }
}

function joint(ctx: CanvasRenderingContext2D, point: Point, radius: number, color: string) {
  ctx.beginPath();
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#14182d";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = "#fff3ce";
  ctx.fillRect(point.x - 1.2, point.y - 1.2, 2.4, 2.4);
}

function head(ctx: CanvasRenderingContext2D, fighter: Fighter, color: string) {
  const head = fighter.points[rig.head];
  const chest = fighter.points[rig.chest];
  const face = fighter.facing;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(Math.atan2(head.x - chest.x, Math.max(9, chest.y - head.y)) * 0.60);
  ctx.fillStyle = "#101324";
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -3, 15, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-face * 12, -11);
  ctx.lineTo(-face * 16, -18);
  ctx.lineTo(-face * 5, -15);
  ctx.lineTo(face * 10, -15);
  ctx.lineTo(face * 12, -9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = fighter.stun ? "#fff0b7" : "#f5fcff";
  for (const offset of [-4, 4]) {
    ctx.beginPath();
    ctx.roundRect(face * 3 + offset - 2.4, -6, 4.8, 5.8, 1.5);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.fillRect(face * 4 - 3, 4, 7, 1.7);
  ctx.restore();
}

export function drawStickman(ctx: CanvasRenderingContext2D, fighter: Fighter, color: string, local: boolean) {
  const { points, x, y, hp, player } = fighter;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (hp > 0) {
    const mainColor = fighter.stun > 0.17 ? "#fff1d1" : color;
    if (fighter.guard) {
      ctx.beginPath();
      ctx.arc(x + fighter.facing * 12, y - 11, 33, -1.3, 1.3, false);
      ctx.strokeStyle = "#afff7db5";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    limb(ctx, points, [rig.chest, rig.rearElbow, rig.rearHand], color + "9f", 6);
    limb(ctx, points, [rig.hips, rig.rearKnee, rig.rearFoot], color + "a9", 7);
    limb(ctx, points, [rig.hips, rig.knee, rig.foot], mainColor, 10);
    limb(ctx, points, [rig.chest, rig.hips], mainColor, 12);
    limb(ctx, points, [rig.chest, rig.elbow, rig.hand], mainColor, 9);
    for (const index of [rig.hips, rig.chest, rig.knee, rig.elbow, rig.rearKnee, rig.rearElbow, rig.hand]) {
      joint(ctx, points[index], index === rig.hips ? 4.8 : 3.5, mainColor);
    }
    head(ctx, fighter, mainColor);

    ctx.fillStyle = "#110f21";
    ctx.beginPath();
    ctx.roundRect(x - 30, y - 68, 60, 9, 3);
    ctx.fill();
    ctx.strokeStyle = local ? "#ffedc6" : "#6e7191";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (hp > 0) {
      ctx.fillStyle = hp > 30 ? color : "#ff626e";
      ctx.beginPath();
      ctx.roundRect(x - 27, y - 66, 54 * hp / 100, 5, 2);
      ctx.fill();
    }
  } else {
    ctx.globalAlpha = 0.74;
    ctx.fillStyle = color;
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    ctx.beginPath();
    ctx.arc(x, y - 9, 13, Math.PI, 0);
    ctx.lineTo(x + 13, y + 10);
    ctx.quadraticCurveTo(x + 6, y + 3, x, y + 11);
    ctx.quadraticCurveTo(x - 6, y + 3, x - 13, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#18182b";
    ctx.fillRect(x - 5, y - 9, 3, 5);
    ctx.fillRect(x + 3, y - 9, 3, 5);
  }

  ctx.font = "800 13px system-ui";
  ctx.textAlign = "center";
  ctx.strokeStyle = "#131222";
  ctx.lineWidth = 4;
  const label = local ? "Bạn" : player.name;
  const labelY = y - (hp ? 73 : 30);
  ctx.strokeText(label, x, labelY, 115);
  ctx.fillStyle = "#fff8e8";
  ctx.fillText(label, x, labelY, 115);
  ctx.restore();
}
