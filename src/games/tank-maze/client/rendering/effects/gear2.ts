import type { Tank } from "../../../logic/types";

/** Draws Luffy's active Gear 2 steam/aura behind the tank sprite. */
export function drawGear2Effect(context: CanvasRenderingContext2D, tank: Tank) {
  if (tank.character !== "luffy" || tank.skillTime <= 0) return;

  const time = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  const pulse = 1 + Math.sin(time * 10) * .08;
  const fade = Math.min(1, tank.skillTime / .35);
  context.save();
  context.translate(tank.x, tank.y);
  context.rotate(tank.angle);
  // Tight pink pressure ribbons wrap around the hull. They stay behind the
  // sprite and read as steam/energy, rather than white painted strokes.
  for (let index = 0; index < 3; index += 1) {
    const phase = time * (index % 2 ? -1.8 : 1.8) + index * 1.9;
    context.save();
    context.globalAlpha = (.42 - index * .07) * fade;
    context.strokeStyle = index === 1 ? "#ff76bc" : "#f52f91";
    context.lineWidth = (2.8 - index * .35) * pulse;
    context.lineCap = "round";
    context.beginPath();
    context.arc(0, 0, (18 + index * 3) * pulse, phase, phase + 1.25);
    context.stroke();
    context.restore();
  }

  // Dense steam puffs vent from the rear of the tank and dissolve outward.
  for (let index = 0; index < 6; index += 1) {
    const phase = (time * (1.15 + index * .06) + index * .17) % 1;
    const x = -14 - phase * (10 + index * 1.5);
    const y = Math.sin(time * 2 + index * 1.4) * (3 + index * .45) + (index - 2.5) * 2.1;
    const radius = 2.4 + phase * 3.2;
    context.globalAlpha = (.34 * (1 - phase) + .035) * fade;
    context.fillStyle = index % 2 ? "#ff8fc8" : "#f5479f";
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}
