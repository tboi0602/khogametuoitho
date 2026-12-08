import type { Tank } from "../../../logic/types";

export function drawSanjiFire(context: CanvasRenderingContext2D, tank: Tank) {
  if (tank.character !== "sanji" || tank.skillTime <= 0) return;
  const time = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  const fade = Math.min(1, tank.skillTime / .35);
  context.save();
  context.translate(tank.x, tank.y);
  context.rotate(tank.angle);
  // A compact red/orange heat aura replaces literal flame silhouettes.
  for (let index = 0; index < 4; index += 1) {
    const phase = time * (index % 2 ? -2.4 : 2.4) + index * 1.7;
    context.globalAlpha = (.5 - index * .07) * fade;
    context.strokeStyle = index % 2 ? "#ff8a3d" : "#ef3023";
    context.lineWidth = 3.8 - index * .45;
    context.lineCap = "round";
    context.beginPath();
    context.arc(0, 0, 18 + index * 3, phase, phase + 1.05);
    context.stroke();
  }
  for (let index = 0; index < 7; index += 1) {
    const phase = time * 4 + index * 1.4;
    const x = Math.cos(phase) * (16 + index % 3 * 2);
    const y = Math.sin(phase) * (13 + index % 2 * 3);
    context.globalAlpha = (.5 - index * .045) * fade;
    context.fillStyle = index % 2 ? "#ffb52e" : "#f0442e";
    context.beginPath(); context.arc(x, y, 1.8 + (index % 2), 0, Math.PI * 2); context.fill();
  }
  context.restore();
}
