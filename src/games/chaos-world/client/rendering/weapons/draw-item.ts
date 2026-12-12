import { weapons, type Weapon } from "../../../logic/arena";
import { weaponKit } from "../../../logic/weapon-kit";

const spriteIndex = Object.fromEntries(weapons.map((name, index) => [name, index])) as Record<Weapon, number>;
const cell = { width: 88, height: 68 };
let atlas: HTMLImageElement | undefined;

function weaponImage() {
  if (!atlas) {
    atlas = new Image();
    atlas.src = "/games/chaos-world/weapons.webp";
  }
  return atlas;
}

export function drawItem(ctx: CanvasRenderingContext2D, x: number, y: number, weapon: Weapon | null, angle = 0, held = false) {
  ctx.save();
  ctx.translate(x, y);
  if (weapon) {
    if (!held) {
      ctx.fillStyle = "#131426";
      ctx.fillRect(-21, 11, 42, 3);
      ctx.fillStyle = weaponKit[weapon].tint;
      ctx.fillRect(-13, 11, 26, 2);
      ctx.translate(0, -8);
    }
    ctx.rotate(angle);
    if (Math.cos(angle) < 0) ctx.scale(1, -1);
    const image = weaponImage();
    if (image.complete && image.naturalWidth) {
      const index = spriteIndex[weapon];
      const scale = held ? 0.76 : 0.69;
      const grip = weapon === "hammer" ? 18 : weapon === "shield" ? 25 : 26;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, index % 4 * cell.width, Math.floor(index / 4) * cell.height, cell.width, cell.height,
        -(held ? grip : cell.width / 2) * scale, -(held && weapon !== "hammer" ? 39 : cell.height / 2) * scale,
        cell.width * scale, cell.height * scale);
    }
  } else {
    ctx.rotate(angle);
    ctx.fillStyle = "#261b25";
    ctx.fillRect(-18, -18, 36, 36);
    ctx.fillStyle = "#b6764b";
    ctx.fillRect(-15, -15, 30, 30);
    ctx.strokeStyle = "#e5a963";
    ctx.lineWidth = 3;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(12, -12);
    ctx.stroke();
  }
  ctx.restore();
}
