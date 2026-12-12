import { height, viewHeight, viewWidth, width } from "../../logic/arena";
import type { World } from "../../logic/model";

export type Camera = { x: number; y: number; zoom: number };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function createCamera(): Camera {
  return { x: width / 2, y: height * 0.61, zoom: 0.88 };
}

export function targetCamera(world: World, playerId: string) {
  const active = world.fighters.filter(fighter => fighter.hp > 0);
  const local = world.fighters.find(fighter => fighter.player.id === playerId);
  const tracked = active.length <= 1 && local && !local.hp && world.settings.ghost === "on" ? [...active, local] : active;
  if (!tracked.length) return createCamera();
  const xs = tracked.map(fighter => fighter.x);
  const ys = tracked.map(fighter => fighter.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const span = right - left;
  const preferred = 0.88 + clamp((Math.hypot(span, bottom - top) - 100) / 660, 0, 1) * 0.22;
  const zoom = Math.min(preferred, viewWidth / (span + 176), viewHeight / (bottom - top + 210));
  return { x: (left + right) / 2, y: (top + bottom) / 2 - 87, zoom };
}

export function moveCamera(camera: Camera, world: World, playerId: string, dt: number) {
  const target = targetCamera(world, playerId);
  const speed = 1 - Math.exp(-7 * dt);
  const active = world.fighters.filter(fighter => fighter.hp);
  camera.zoom += (target.zoom - camera.zoom) * speed;
  camera.x += (target.x - camera.x) * speed;
  camera.y += (target.y - camera.y) * speed;
  if (active.length) {
    const xs = active.map(fighter => fighter.x);
    const ys = active.map(fighter => fighter.y);
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    camera.zoom = Math.min(camera.zoom, viewWidth / (right - left + 135), viewHeight / (bottom - top + 165));
    const halfWidth = viewWidth / (camera.zoom * 2);
    const halfHeight = viewHeight / (camera.zoom * 2);
    camera.x = clamp(camera.x, right - halfWidth + 65, left + halfWidth - 65);
    camera.y = clamp(camera.y, bottom - halfHeight + 48, top + halfHeight - 105);
  }
}

export function screenToWorld(camera: Camera, x: number, y: number) {
  return {
    x: camera.x + (x - viewWidth / 2) / camera.zoom,
    y: camera.y + (y - viewHeight / 2) / camera.zoom,
  };
}
