import type { WeaponKind } from "../../../../logic/types";
import type { TankCharacter } from "./characters";
export type TankVariant = TankCharacter;

// Sprite placement is in gameplay coordinates. Turret files are alpha-cropped
// assets; their original socket coordinates are kept below so the pivot stays
// stable while transparent padding no longer affects visual alignment.
const sources = {
  green: {
    body: "/games/tank-maze/assets/tanks/green/tank-body.webp",
    turret: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-normal.webp",
    homing: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-homing.webp",
    shotgun: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-shotgun.webp",
    gatling: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-gatling.webp",
    laser: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-laser.webp",
    frag: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-frag.webp",
    mine: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-mine.webp",
    deathray: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-deathray.webp",
    teleport: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-teleport.webp?v=2",
    ricochet: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-ricochet.webp?v=2",
    cloaked: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-cloaked.webp?v=2",
    nuclear: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-nuclear.webp?v=2",
  },
  red: {
    body: "/games/tank-maze/assets/tanks/red/tank-body.webp",
    turret: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-normal.webp",
    homing: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-homing.webp",
    shotgun: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-shotgun.webp",
    gatling: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-gatling.webp",
    laser: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-laser.webp",
    frag: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-frag.webp",
    mine: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-mine.webp",
    deathray: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-deathray.webp",
    teleport: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-teleport.webp?v=2",
    ricochet: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-ricochet.webp?v=2",
    cloaked: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-cloaked.webp?v=2",
    nuclear: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-nuclear.webp?v=2",
  },
  luffy: {
    body: "/games/tank-maze/assets/tanks/luffy/tank-body-luffy.webp",
    turret: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-normal-luffy.webp",
    homing: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-homing-luffy.webp",
    shotgun: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-shotgun-luffy.webp",
    gatling: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-gatling-luffy.webp",
    laser: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-laser-luffy.webp",
    frag: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-frag-luffy.webp",
    mine: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-mine-luffy.webp",
    deathray: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-deathray-luffy.webp",
    teleport: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-teleport-luffy.webp",
    ricochet: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-ricochet-luffy.webp",
    cloaked: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-cloaked-luffy.webp",
    nuclear: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-nuclear-luffy.webp",
  },
  zoro: {
    body: "/games/tank-maze/assets/tanks/zoro/tank-body-zoro.webp",
    turret: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-normal-zoro.webp",
    homing: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-homing-zoro.webp",
    shotgun: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-shotgun-zoro.webp",
    gatling: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-gatling-zoro.webp",
    laser: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-laser-zoro.webp",
    frag: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-frag-zoro.webp",
    mine: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-mine-zoro.webp",
    deathray: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-deathray-zoro.webp",
    teleport: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-teleport-zoro.webp",
    ricochet: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-ricochet-zoro.webp",
    cloaked: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-cloaked-zoro.webp",
    nuclear: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-nuclear-zoro.webp",
  },
  sanji: {
    body: "/games/tank-maze/assets/tanks/sanji/tank-body-sanji.webp",
    turret: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-normal-sanji.webp",
    homing: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-homing-sanji.webp",
    shotgun: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-shotgun-sanji.webp",
    gatling: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-gatling-sanji.webp",
    laser: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-laser-sanji.webp",
    frag: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-frag-sanji.webp",
    mine: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-mine-sanji.webp",
    deathray: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-deathray-sanji.webp",
    teleport: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-teleport-sanji.webp",
    ricochet: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-ricochet-sanji.webp",
    cloaked: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-cloaked-sanji.webp",
    nuclear: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-nuclear-sanji.webp",
  },
} as const;
const sharedSources = {
  muzzleFlash: "/games/tank-maze/assets/tanks/muzzle-flash.webp",
} as const;
type SpriteKey = keyof typeof sources.green | keyof typeof sharedSources;
const images = new Map<string, HTMLImageElement>();
const scaledSprites = new Map<string, HTMLCanvasElement>();
const listeners = new Set<() => void>();
const turretCrop = {
  green: {
    turret: [333, 358, 1254], homing: [331, 361, 1280], shotgun: [330, 360, 1280], gatling: [331, 361, 1280], laser: [331, 361, 1280], frag: [330, 361, 1280], mine: [191, 363, 1280], deathray: [331, 361, 1280],
    teleport: [332, 362, 1280], ricochet: [329, 362, 1280], cloaked: [329, 362, 1280], nuclear: [331, 362, 1280],
  },
  red: {
    turret: [333, 358, 1254], homing: [331, 361, 1280], shotgun: [330, 360, 1280], gatling: [331, 361, 1280], laser: [331, 361, 1280], frag: [330, 361, 1280], mine: [191, 363, 1280], deathray: [331, 361, 1280],
    teleport: [323, 354, 1280], ricochet: [323, 353, 1280], cloaked: [322, 354, 1280], nuclear: [322, 353, 1280],
  },
} as const;
export function preloadSprites(onProgress?: (loaded: number, total: number) => void) {
  // Other turrets load on demand. Keep the base turret visible during decode.
  const variants = Object.keys(sources) as TankVariant[];
  const requests = variants.flatMap(variant => [
    requestImage("body", variant), requestImage("turret", variant),
  ]);
  requests.push(requestImage("muzzleFlash"));
  let loaded = 0;
  return Promise.all(requests.map(async image => {
    await image.decode();
    onProgress?.(++loaded, requests.length);
  }));
}
function requestImage(key: SpriteKey, variant: TankVariant = "green") {
  const cacheKey = variant + ":" + key;
  const cached = images.get(cacheKey);
  if (cached) return cached;
  const image = new Image();
  images.set(cacheKey, image);
  image.onload = () => listeners.forEach(listener => listener());
  image.onerror = () => images.delete(cacheKey);
  image.src = key === "muzzleFlash" ? sharedSources[key] : sources[variant][key];
  return image;
}
function getImage(key: SpriteKey, variant: TankVariant = "green") {
  if (typeof Image === "undefined") return null;
  const image = requestImage(key, variant);
  return image.complete && image.naturalWidth > 0 ? image : null;
}
function getScaled(key: SpriteKey, width: number, height: number, variant: TankVariant = "green", quality = 1) {
  const cacheKey = `${variant}:${key}:${width}:${height}:${quality}`;
  const cached = scaledSprites.get(cacheKey); if (cached) return cached;
  const source = getImage(key, variant); if (!source) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * 2 * quality); canvas.height = Math.ceil(height * 2 * quality);
  const context = canvas.getContext("2d"); if (!context) return null;
  context.imageSmoothingEnabled = true; context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  scaledSprites.set(cacheKey, canvas); return canvas;
}
export function subscribeSprites(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function drawSpriteBody(context: CanvasRenderingContext2D, variant: TankVariant = "green", quality = 1) {
  const original = getImage("body", variant);
  if (!original) return false;
  const height = 32 * original.naturalHeight / original.naturalWidth;
  const source = getScaled("body", 32, height, variant, quality);
  if (!source) return false;
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.filter = "brightness(1.3) saturate(1.15)";
  context.drawImage(source, -16, -height / 2, 32, height);
  context.restore();
  return true;
}
export function drawSpriteTurret(context: CanvasRenderingContext2D, weapon: WeaponKind | null = null, variant: TankVariant = "green"): boolean {
  const key: keyof typeof sources.green = weapon ?? "turret";
  const source = getImage(key, variant);
  if (!source) return key !== "turret" && drawSpriteTurret(context, undefined, variant);
  const cropVariant = variant === "green" || variant === "red" ? variant : "green";
  const [cropX, cropY, originalSize] = turretCrop[cropVariant][key];
  const scale = 44.8 / originalSize;
  const width = 814 * scale;
  // Green/red files are alpha-cropped to the canonical 814×541 canvas. The
  // character turrets are full-canvas exports with different aspect ratios;
  // preserve their native ratio instead of squeezing them into that crop.
  const height = variant === "green" || variant === "red"
    ? 541 * scale
    : width * source.naturalHeight / source.naturalWidth;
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
