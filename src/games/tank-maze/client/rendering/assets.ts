import type { WeaponKind } from "../../logic/types";

const paths = {
  laser: "/games/tank-maze/assets/pickups/pickup-laser.webp",
  shotgun: "/games/tank-maze/assets/pickups/pickup-shotgun.webp",
  gatling: "/games/tank-maze/assets/pickups/pickup-gatling.webp",
  homing: "/games/tank-maze/assets/pickups/pickup-homing.webp",
  frag: "/games/tank-maze/assets/pickups/pickup-frag.webp",
  mine: "/games/tank-maze/assets/pickups/pickup-mine.webp",
  deathray: "/games/tank-maze/assets/pickups/pickup-deathray.webp",
  teleport: "/games/tank-maze/assets/pickups/pickup-teleport.webp",
  ricochet: "/games/tank-maze/assets/pickups/pickup-ricochet.webp",
  cloaked: "/games/tank-maze/assets/pickups/pickup-cloaked.webp",
  nuclear: "/games/tank-maze/assets/pickups/pickup-nuclear.webp",
} satisfies Record<string, string>;
const images = new Map<string, HTMLImageElement>();
const listeners = new Set<() => void>();
export let assetVersion = 0;
export function preloadPickupAssets(onProgress?: (loaded: number, total: number) => void) {
  const keys = Object.keys(paths) as Array<keyof typeof paths>;
  let loaded = 0;
  return Promise.all(keys.map(async key => {
    await requestPickup(key).decode();
    onProgress?.(++loaded, keys.length);
  }));
}
function requestPickup(key: keyof typeof paths) {
  const cached = images.get(key);
  if (cached) return cached;
  const value = new Image();
  images.set(key, value);
  value.onload = () => { assetVersion += 1; listeners.forEach(listener => listener()); };
  value.onerror = () => images.delete(key);
  value.src = paths[key];
  return value;
}
function image(key: keyof typeof paths) {
  if (typeof Image === "undefined") return null;
  const value = requestPickup(key);
  return value.complete && value.naturalWidth > 0 ? value : null;
}
export function subscribeArenaAssets(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); }
export function drawWallTexture(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  x = Math.round(x); y = Math.round(y); width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
  context.save();
  const radius = Math.min(5, Math.floor(Math.min(width, height) / 3));
  context.beginPath(); context.roundRect(x, y, width, height, radius);
  context.fillStyle = "#26373d"; context.fill();
  if (width > 4 && height > 4) {
    const wall = context.createLinearGradient(x, y, x, y + height);
    wall.addColorStop(0, "#9aafb1"); wall.addColorStop(.16, "#71898d"); wall.addColorStop(.55, "#52686d"); wall.addColorStop(1, "#3b4e54");
    context.beginPath(); context.roundRect(x + 2, y + 2, width - 4, height - 4, Math.max(1, radius - 1));
    context.fillStyle = wall; context.fill();
    context.globalAlpha = .82; context.fillStyle = "#e3f1ef";
    context.fillRect(x + 4, y + 3, Math.max(1, width - 8), 1);
    context.globalAlpha = .65; context.fillStyle = "#26383e";
    context.fillRect(x + 4, y + height - 4, Math.max(1, width - 8), 2);
    context.globalAlpha = .45; context.fillStyle = "#9dd8d3";
    if (width >= height) context.fillRect(x + 6, y + Math.max(4, height / 2 - .5), Math.max(1, width - 12), 1);
    else context.fillRect(x + Math.max(4, width / 2 - .5), y + 6, 1, Math.max(1, height - 12));
    if (width > 30 && height > 10) {
      context.globalAlpha = .3; context.fillStyle = "#dce9e9";
      for (let marker = x + 14; marker < x + width - 8; marker += 30) context.fillRect(marker, y + 5, 2, Math.min(2, Math.max(1, height - 10)));
    }
  }
  context.restore();
}
export function drawPickupSprite(context: CanvasRenderingContext2D, kind: WeaponKind, size = 30) {
  const key = kind in paths ? kind as keyof typeof paths : "frag";
  const pickup = image(key); if (!pickup) return false;
  context.save(); context.imageSmoothingEnabled = true; context.imageSmoothingQuality = "high";
  const scale = size / Math.max(pickup.naturalWidth, pickup.naturalHeight);
  const width = pickup.naturalWidth * scale;
  const height = pickup.naturalHeight * scale;
  context.drawImage(pickup, -width / 2, -height / 2, width, height); context.restore(); return true;
}

