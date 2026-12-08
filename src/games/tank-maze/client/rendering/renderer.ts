import type { TankMazeView } from "../../logic/types";
import { drawStaticArena } from "./arena/draw-arena";
import { drawTanks } from "./characters/tank/draw-tank";
import { updateEffects } from "./effects/state";
import { drawTrails } from "./effects/trails";
import { drawExplosions } from "./effects/explosions";
import { drawMines } from "./weapons/mines";
import { drawPickups } from "./weapons/pickups";
import { drawProjectiles } from "./weapons/projectiles";
import { drawBeams } from "./weapons/beams";
import { fragmentShake } from "./effects/camera-shake";
import { drawNuclearStrikes } from "./effects/nuclear-strikes";

export function renderTankMaze(context: CanvasRenderingContext2D, view: TankMazeView, width: number, height: number, animate = true) {
  const { maze } = view;
  const scale = Math.min(width / maze.width, height / maze.height);
  const offsetX = (width - maze.width * scale) / 2;
  const offsetY = (height - maze.height * scale) / 2;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  const reducedMotion = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shake = fragmentShake(view.blasts ?? [], animate, reducedMotion);
  context.save();
  context.translate(offsetX + shake.x, offsetY + shake.y);
  context.scale(scale, scale);
  drawStaticArena(context, maze);
  drawNuclearStrikes(context, view);
  const { fx, dt } = updateEffects(view, context.canvas, animate);
  drawTrails(context, view, fx, dt, animate);
  drawMines(context, view);
  drawExplosions(context, view, fx, dt);
  drawPickups(context, view);
  drawProjectiles(context, view);
  drawBeams(context, view);
  drawTanks(context, view);
  context.restore();
}
