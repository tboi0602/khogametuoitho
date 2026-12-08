import type { WeaponKind } from "../../../../logic/types";
import { drawSpriteBody, drawSpriteTurret, type TankVariant } from "./sprites";

export function drawTankAppearance(context: CanvasRenderingContext2D, color: string, weapon: WeaponKind | null, variant: TankVariant = "green", quality = 1) {
  context.save();
  drawSpriteBody(context, variant, quality);
  drawSpriteTurret(context, weapon, variant);
  context.restore();
}
