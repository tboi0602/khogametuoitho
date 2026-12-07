import type { TankMazeView } from "../../../logic/types";
import { tankIdentity } from "../characters/tank/identity";
type Smoke = { x: number; y: number; age: number; drift: number; size: number };
export type Effects = { match: string; round: number; time: number; smoke: Smoke[]; missileTrails: Map<number, { x: number; y: number; age: number; color: string }[]>; explosions: { x: number; y: number; age: number; color: string }[]; tanks: Map<string, { x: number; y: number; angle: number; distance: number; alive: boolean }> };
const effects = new WeakMap<HTMLCanvasElement, Effects>();

export function updateEffects(view: TankMazeView, canvas: HTMLCanvasElement, animate: boolean) {
  const now = performance.now();
  let fx = effects.get(canvas);
  if (!fx || fx.match !== view.matchId || fx.round !== view.round) {
    fx = { match: view.matchId, round: view.round, time: now, smoke: [], missileTrails: new Map(), explosions: [], tanks: new Map() };
    effects.set(canvas, fx);
  }
  const dt = animate ? Math.min(.05, (now - fx.time) / 1000) : 0;
  fx.time = now;
  const reducedMotion = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const tank of view.tanks) {
    const old = fx.tanks.get(tank.playerId);
    if (old?.alive && !tank.alive) fx.explosions.push({ x: tank.x, y: tank.y, age: 0, color: tankIdentity(tank.seat).color });
    const distance = old ? Math.hypot(tank.x - old.x, tank.y - old.y) : 0;
    let accumulated = old?.distance ?? 0;
    if (animate && tank.alive && !reducedMotion && old && distance < 20) {
      accumulated += distance;
      if (accumulated >= 4) {
        const backwards = (tank.x - old.x) * Math.cos(tank.angle) + (tank.y - old.y) * Math.sin(tank.angle) < 0;
        const direction = backwards ? 1 : -1;
        fx.smoke.push({ x: tank.x + Math.cos(tank.angle) * 18 * direction, y: tank.y + Math.sin(tank.angle) * 18 * direction, age: 0, drift: Math.sin(now * .017) * 8, size: 3 + (fx.smoke.length % 3) });
        accumulated %= 4;
      }
    }
    fx.tanks.set(tank.playerId, { x: tank.x, y: tank.y, angle: tank.angle, distance: accumulated, alive: tank.alive });
  }
  return { fx, dt };
}
