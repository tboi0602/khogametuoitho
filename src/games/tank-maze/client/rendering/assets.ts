import type { WeaponKind } from "../../logic/types";

const paths = {
  laser: "/games/tank-maze/assets/pickups/pickup-laser.png",
  shotgun: "/games/tank-maze/assets/pickups/pickup-shotgun.png",
  gatling: "/games/tank-maze/assets/pickups/pickup-gatling.png",
  homing: "/games/tank-maze/assets/pickups/pickup-homing.png",
  frag: "/games/tank-maze/assets/pickups/pickup-frag.png",
  mine: "/games/tank-maze/assets/pickups/pickup-mine.png",
  deathray: "/games/tank-maze/assets/pickups/pickup-deathray.png",
  teleport: "/games/tank-maze/assets/pickups/pickup-teleport.png",
  ricochet: "/games/tank-maze/assets/pickups/pickup-ricochet.png",
  cloaked: "/games/tank-maze/assets/pickups/pickup-cloaked.png",
  nuclear: "/games/tank-maze/assets/pickups/pickup-nuclear.png",
} satisfies Record<string, string>;
const images = new Map<string, HTMLImageElement>();
const listeners = new Set<() => void>();
export let assetVersion = 0;
export function preloadPickupAssets(onProgress?: (loaded: number, total: number) => void) {
  const entries = Object.entries(paths) as Array<[keyof typeof paths, string]>;
  let loaded = 0;
  return Promise.all(entries.map(([key, path]) => new Promise<void>((resolve, reject) => {
    const cached = images.get(key);
    if (cached?.complete && cached.naturalWidth > 0) { loaded += 1; onProgress?.(loaded, entries.length); resolve(); return; }
    const image = cached ?? new Image();
    images.set(key, image);
    image.onload = () => { loaded += 1; onProgress?.(loaded, entries.length); resolve(); };
    image.onerror = () => reject(new Error(`Không tải được asset: ${path}`));
    image.src = path;
  })));
}
function image(key: keyof typeof paths) {
  let value = images.get(key);
  if (!value && typeof Image !== "undefined") {
    value = new Image(); images.set(key, value); value.onload = () => { assetVersion += 1; listeners.forEach((listener) => listener()); }; value.src = paths[key];
  }
  return value?.complete && value.naturalWidth > 0 ? value : null;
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

