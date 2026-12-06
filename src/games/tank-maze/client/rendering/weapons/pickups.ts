import type { TankMazeView } from "../../../logic/types";
import { drawWeaponIcon } from "./icons";
import { drawPickupSprite } from "../assets";

export function drawPickups(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const pickup of view.pickups ?? []) {
    context.save();
    context.translate(pickup.x, pickup.y);
    context.rotate(((pickup.id % 5) - 2) * .17);
    if (drawPickupSprite(context, pickup.kind, 26)) { context.restore(); continue; }
    const material = context.createLinearGradient(-12, -12, 12, 12);
    material.addColorStop(0, "#c4c4c4"); material.addColorStop(1, "#777");
    context.fillStyle = material;
    context.strokeStyle = "#999";
    context.lineWidth = 1;
    context.fillRect(-12, -12, 24, 24); context.strokeRect(-12, -12, 24, 24);
    context.strokeStyle = "#ddd";
    context.beginPath(); context.moveTo(-11, 10); context.lineTo(-11, -11); context.lineTo(10, -11); context.stroke();
    context.scale(.7, .7);
    drawWeaponIcon(context, pickup.kind);
    context.restore();
  }
}
