import type { WeaponKind } from "../../../../logic/types";
import { drawSpriteBody, drawSpriteTurret, type TankVariant } from "./sprites";

export function drawTankAppearance(context: CanvasRenderingContext2D, color: string, weapon: WeaponKind | null, variant: TankVariant = "green") {
  context.save();
  drawSpriteBody(context, variant);
  drawSpriteTurret(context, weapon, variant);
  context.restore();
}
