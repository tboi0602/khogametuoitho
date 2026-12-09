import type { WeaponKind } from "../../../../logic/types";
import type { TankCharacter } from "./characters";
export type TankVariant = TankCharacter;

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
    teleport: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-teleport.png?v=2",
    ricochet: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-ricochet.png?v=2",
    cloaked: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-cloaked.png?v=2",
    nuclear: "/games/tank-maze/assets/tanks/green/turrets/tank-turret-nuclear.png?v=2",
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
    teleport: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-teleport.png?v=2",
    ricochet: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-ricochet.png?v=2",
    cloaked: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-cloaked.png?v=2",
    nuclear: "/games/tank-maze/assets/tanks/red/turrets/tank-turret-nuclear.png?v=2",
  },
  luffy: {
    body: "/games/tank-maze/assets/tanks/luffy/tank-body-luffy.png",
    turret: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-normal-luffy.png",
    homing: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-homing-luffy.png",
    shotgun: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-shotgun-luffy.png",
    gatling: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-gatling-luffy.png",
    laser: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-laser-luffy.png",
    frag: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-frag-luffy.png",
    mine: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-mine-luffy.png",
    deathray: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-deathray-luffy.png",
    teleport: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-teleport-luffy.png",
    ricochet: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-ricochet-luffy.png",
    cloaked: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-cloaked-luffy.png",
    nuclear: "/games/tank-maze/assets/tanks/luffy/turrets/tank-turret-nuclear-luffy.png",
  },
  zoro: {
    body: "/games/tank-maze/assets/tanks/zoro/tank-body-zoro.png",
    turret: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-normal-zoro.png",
    homing: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-homing-zoro.png",
    shotgun: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-shotgun-zoro.png",
    gatling: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-gatling-zoro.png",
    laser: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-laser-zoro.png",
    frag: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-frag-zoro.png",
    mine: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-mine-zoro.png",
    deathray: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-deathray-zoro.png",
    teleport: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-teleport-zoro.png",
    ricochet: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-ricochet-zoro.png",
    cloaked: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-cloaked-zoro.png",
    nuclear: "/games/tank-maze/assets/tanks/zoro/turrets/tank-turret-nuclear-zoro.png",
  },
  sanji: {
    body: "/games/tank-maze/assets/tanks/sanji/tank-body-sanji.png",
    turret: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-normal-sanji.png",
    homing: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-homing-sanji.png",
    shotgun: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-shotgun-sanji.png",
    gatling: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-gatling-sanji.png",
    laser: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-laser-sanji.png",
    frag: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-frag-sanji.png",
    mine: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-mine-sanji.png",
    deathray: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-deathray-sanji.png",
    teleport: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-teleport-sanji.png",
    ricochet: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-ricochet-sanji.png",
    cloaked: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-cloaked-sanji.png",
    nuclear: "/games/tank-maze/assets/tanks/sanji/turrets/tank-turret-nuclear-sanji.png",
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
  const requests: Promise<void>[] = [];
  const variants = Object.keys(sources) as TankVariant[];
  const total = variants.reduce((count, variant) => count + Object.values(sources[variant]).length, 0) + 1;
  let loaded = 0;
  const load = (cacheKey: string, path: string) => new Promise<void>((resolve, reject) => {
    const cached = images.get(cacheKey);
    if (cached?.complete && cached.naturalWidth > 0) { loaded += 1; onProgress?.(loaded, total); resolve(); return; }
    const image = new Image();
    images.set(cacheKey, image);
    image.onload = () => { loaded += 1; onProgress?.(loaded, total); resolve(); };
    image.onerror = () => reject(new Error(`Không tải được asset: ${path}`));
    image.src = path;
  });
  for (const variant of variants) {
    for (const [key, path] of Object.entries(sources[variant])) {
      requests.push(load(`${variant}:${key}`, path));
    }
  }
  requests.push(load("green:muzzleFlash", sharedSources.muzzleFlash));
  return Promise.all(requests);
}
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
export function drawSpriteTurret(context: CanvasRenderingContext2D, weapon: WeaponKind | null = null, variant: TankVariant = "green") {
  const key: keyof typeof sources.green = weapon ?? "turret";
  const source = getImage(key, variant);
  if (!source) return false;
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
