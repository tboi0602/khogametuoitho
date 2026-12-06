import type { WeaponKind } from "../../../../logic/types";
export type TankVariant = "green" | "red";

// Sprite placement is in gameplay coordinates. Turret files are alpha-cropped
// assets; their original socket coordinates are kept below so the pivot stays
// stable while transparent padding no longer affects visual alignment.
const sources = {
  green: {
    body: "/games/tank-maze/assets/tanks/green/tank-body.png",
    turret: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-normal.png",
    homing: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-homing.png",
    shotgun: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-shotgun.png",
    gatling: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-gatling.png",
    laser: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-laser.png",
    frag: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-frag.png",
    mine: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-mine.png",
    deathray: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-deathray.png",
  },
  red: {
    body: "/games/tank-maze/assets/tanks/red/tank-body.png",
    turret: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-normal.png",
    homing: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-homing.png",
    shotgun: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-shotgun.png",
    gatling: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-gatling.png",
    laser: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-laser.png",
    frag: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-frag.png",
    mine: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-mine.png",
    deathray: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-deathray.png",
  },
} as const;
const sharedSources = {
  muzzleFlash: "/games/tank-maze/assets/tanks/muzzle-flash.png",
} as const;
type SpriteKey = keyof typeof sources.green | keyof typeof sharedSources;
const images = new Map<string, HTMLImageElement>();
const scaledSprites = new Map<string, HTMLCanvasElement>();
const listeners = new Set<() => void>();
const turretCrop = {
  turret: [333, 358, 1254], homing: [331, 361, 1280], shotgun: [330, 360, 1280],
  gatling: [331, 361, 1280], laser: [331, 361, 1280], frag: [330, 361, 1280],
  mine: [191, 363, 1280], deathray: [331, 361, 1280],
} as const;
function getImage(key: SpriteKey, variant: TankVariant = "green") {
  const path = key === "muzzleFlash" ? sharedSources[key] : sources[variant][key];
  const cacheKey = `${variant}:${key}`;
  let image = images.get(cacheKey);
  if (!image && typeof Image !== "undefined") {
    image = new Image();
    images.set(cacheKey, image);
    image.onload = () => listeners.forEach((listener) => listener());
    image.src = path;
  }
  return image?.complete && image.naturalWidth > 0 ? image : null;
}
function getScaled(key: SpriteKey, width: number, height: number, variant: TankVariant = "green") {
  const cacheKey = `${variant}:${key}:${width}:${height}`;
  const cached = scaledSprites.get(cacheKey); if (cached) return cached;
  const source = getImage(key, variant); if (!source) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * 2); canvas.height = Math.ceil(height * 2);
  const context = canvas.getContext("2d"); if (!context) return null;
  context.imageSmoothingEnabled = true; context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  scaledSprites.set(cacheKey, canvas); return canvas;
}
export function subscribeSprites(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function drawSpriteBody(context: CanvasRenderingContext2D, variant: TankVariant = "green") {
  const source = getImage("body", variant);
  const height = source ? 32 * source.naturalHeight / source.naturalWidth : 20;
  const image = getScaled("body", 32, height, variant);
  if (!image) return false;
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.filter = "brightness(1.3) saturate(1.15)";
  context.drawImage(image, -16, -height / 2, 32, height);
  context.restore();
  return true;
}
export function drawSpriteTurret(context: CanvasRenderingContext2D, weapon: WeaponKind | null = null, variant: TankVariant = "green") {
  const key = weapon ?? "turret";
  const source = getImage(key, variant);
  if (!source) return false;
  const [cropX, cropY, originalSize] = turretCrop[key];
  const scale = 44.8 / originalSize;
  const width = source.naturalWidth * scale;
  const height = source.naturalHeight * scale;
  const socketX = (600 - cropX) * scale;
  const socketY = (630 - cropY) * scale;
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, -socketX, -socketY, width, height);
  context.restore();
  return true;
}

export function drawMuzzleFlash(context: CanvasRenderingContext2D, size = 24) {
  const image = getScaled("muzzleFlash", size, size);
  if (!image) return false;
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, -size / 2, -size / 2, size, size);
  context.restore();
  return true;
}
