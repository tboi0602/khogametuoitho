import type { Tank } from "../../../logic/types";

export function drawZoroAura(context: CanvasRenderingContext2D, tank: Tank) {
  if (tank.character !== "zoro" || tank.skillTime <= 0) return;
  const time = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  const fade = Math.min(1, tank.skillTime / .35);
  context.save();
  context.translate(tank.x, tank.y);
  context.rotate(tank.angle);

  // Emerald pressure aura, kept translucent so the tank remains readable.
  for (let index = 0; index < 4; index += 1) {
    context.globalAlpha = (.62 - index * .1) * fade;
    context.strokeStyle = index === 1 ? "#86efac" : "#22c55e";
    context.lineWidth = 4.5 - index * .55;
    context.lineCap = "round";
    context.beginPath();
    const phase = time * (index % 2 ? -2.2 : 2.2) + index * 2;
    context.arc(0, 0, 19 + index * 4.5, phase, phase + 1.3);
    context.stroke();
  }

  context.restore();
}
