import { viewHeight, viewWidth } from "../../logic/arena";
import type { World } from "../../logic/model";
import { rig } from "../../logic/ragdoll";
import type { Camera } from "./camera";
import { drawArena } from "./arena/draw-arena";
import { drawStickman } from "./characters/stickman/draw-stickman";
import { drawDamageLabels, drawRopes } from "./effects/draw-effects";
import { createPixelCombat } from "./effects/pixel-combat.js";
import { drawItem } from "./weapons/draw-item";
import { drawProjectiles } from "./weapons/draw-projectiles";

const palette = ["#ffcb79", "#77f0d7", "#fc99ae", "#bda4ff", "#8ebcff", "#ff8a72", "#deee83", "#9ee4ff"];

export function drawWorld(canvas: HTMLCanvasElement, world: World, playerId: string, camera: Camera,
  pixelCombat: ReturnType<typeof createPixelCombat>) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, viewWidth, viewHeight);
  ctx.save();
  ctx.translate(viewWidth / 2, viewHeight / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawArena(ctx, world.arenaId, world.crane);
  pixelCombat.background(ctx, world);
  drawRopes(ctx, world);
  for (const item of world.items) drawItem(ctx, item.x, item.y, item.weapon, item.vx / 480);
  for (const fighter of world.fighters) {
    if (!fighter.hp && world.settings.ghost === "off") continue;
    drawStickman(ctx, fighter, palette[fighter.player.seat % palette.length], fighter.player.id === playerId);
    if (fighter.weapon) {
      const hand = fighter.points[rig.hand];
      drawItem(ctx, hand.x, hand.y, fighter.weapon, fighter.grip.angle, true);
    }
  }
  drawProjectiles(ctx, world.projectiles);
  pixelCombat.foreground(ctx, world);
  drawDamageLabels(ctx, world);
  ctx.restore();
}
