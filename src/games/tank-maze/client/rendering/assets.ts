import type { WeaponKind } from "../../logic/types";

const paths = {
  laser: "/games/tank-maze/assets/pickups/pickup-laser.png",
  shotgun: "/games/tank-maze/assets/pickups/pickup-shotgun.png",
  gatling: "/games/tank-maze/assets/pickups/pickup-gatling.png",
  homing: "/games/tank-maze/assets/pickups/pickup-homing.png",
  frag: "/games/tank-maze/assets/pickups/pickup-frag.png",
  mine: "/games/tank-maze/assets/pickups/pickup-mine.png",
  deathray: "/games/tank-maze/assets/pickups/pickup-deathray.png",
} satisfies Record<string, string>;
const images = new Map<string, HTMLImageElement>();
const listeners = new Set<() => void>();
export let assetVersion = 0;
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
  context.fillStyle = "#19241f";
  context.fillRect(x, y, width, height);
  if (width > 4 && height > 4) {
    context.fillStyle = "#718879";
    context.fillRect(x + 2, y + 2, width - 4, height - 4);
    context.fillStyle = "#34443d";
    context.fillRect(x + 3, y + 3, width - 6, height - 6);
    context.fillStyle = "#b8d1b5";
    context.globalAlpha = .45;
    context.fillRect(x + 3, y + 3, Math.max(1, width - 6), 1);
    context.globalAlpha = .28;
    context.fillStyle = "#101713";
    context.fillRect(x + 3, y + height - 4, Math.max(1, width - 6), 1);
  }
  context.restore();
}
export function drawPickupSprite(context: CanvasRenderingContext2D, kind: WeaponKind, size = 30) {
  const pickup = image(kind); if (!pickup) return false;
  context.save(); context.imageSmoothingEnabled = true; context.imageSmoothingQuality = "high";
  const scale = size / Math.max(pickup.naturalWidth, pickup.naturalHeight);
  const width = pickup.naturalWidth * scale;
  const height = pickup.naturalHeight * scale;
  context.drawImage(pickup, -width / 2, -height / 2, width, height); context.restore(); return true;
}
