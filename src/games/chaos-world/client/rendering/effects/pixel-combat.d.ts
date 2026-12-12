import type { World } from "../../../logic/model";
export function createPixelCombat(): {
  background(ctx: CanvasRenderingContext2D, world: World): void;
  foreground(ctx: CanvasRenderingContext2D, world: World): void;
};
