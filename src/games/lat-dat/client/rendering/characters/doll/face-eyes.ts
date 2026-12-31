import type { BodyBuild } from "../../../../logic/look";

export type Ctx = CanvasRenderingContext2D;

export const EYE_DX = 104;
export const EYE_Y = 198;
export const BROW_Y = 114;
export const MOUTH_Y = 294;
export const CHEEK_DX = 152;
export const CHEEK_Y = 264;

export const INK = "#35211c";
export const SOFT_INK = "#56342c";
export const LIPS = "#e07b88";

export type IrisPalette = {
  top: string;
  mid: string;
  glow: string;
  pupil: string;
};

export const IRIS_THEMES: Record<string, IrisPalette> = {
  warm: { top: "#2b1811", mid: "#6f442a", glow: "#e6a55e", pupil: "#1c0f0a" },
  amber: { top: "#351d10", mid: "#8f5526", glow: "#f6c16d", pupil: "#221108" },
  dark: { top: "#181a28", mid: "#363c56", glow: "#7f8cb5", pupil: "#10111a" },
  blue: { top: "#173359", mid: "#327ec2", glow: "#8ad7ff", pupil: "#0f203b" },
  emerald: { top: "#144336", mid: "#2d8f6f", glow: "#8ce8c1", pupil: "#0d2b22" },
  crimson: { top: "#4a111d", mid: "#a62940", glow: "#ff8c9b", pupil: "#2c0810" },
  violet: { top: "#2d1d52", mid: "#6f4eb3", glow: "#cfaeff", pupil: "#1a1033" },
};

export function stroke(c: Ctx, width: number, color = INK) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
}

export function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function drawSparkleStar(c: Ctx, x: number, y: number, r: number, color = "#ffffff") {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

export type EyeOptions = {
  size?: number;
  build?: BodyBuild;
  palette?: IrisPalette;
  lashes?: boolean;
  star?: boolean;
  halfLid?: number;
  yOffset?: number;
};

/**
 * Glossy Nendoroid / chibi eye with warm sclera shading, multi-tone gradient iris,
 * glowing lower crescent bounce, tapered upper lash arch (no harsh 360° bottom ring),
 * subtle double eyelid, and crisp catchlights.
 */
export function drawCuteEye(c: Ctx, x: number, opts: EyeOptions = {}) {
  const {
    size = 1.0,
    build = "male",
    palette = IRIS_THEMES.warm,
    lashes = build === "female",
    star = false,
    halfLid = 0,
    yOffset = 0,
  } = opts;
  const female = build === "female";
  const cy = EYE_Y + yOffset;
  const rx = 44 * size * (female ? 1.05 : 0.99);
  const ry = 49 * size * (female ? 1.08 : 0.97);
  const out = x < 256 ? -1 : 1;

  // 1. Sclera with soft top shadow for natural 3D depth.
  c.save();
  c.beginPath();
  c.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
  const scleraGrad = c.createLinearGradient(x, cy - ry, x, cy + ry);
  scleraGrad.addColorStop(0, "#e5dcd8");
  scleraGrad.addColorStop(0.26, "#fffdf9");
  scleraGrad.addColorStop(1, "#fffefc");
  c.fillStyle = scleraGrad;
  c.fill();
  c.clip();

  // 2. Multi-tone gradient iris + lower glowing bounce crescent + centered soft pupil.
  const irx = rx * 0.78;
  const iry = ry * 0.80;
  const iy = cy + 3 * size;
  const irisGrad = c.createLinearGradient(x, iy - iry, x, iy + iry);
  irisGrad.addColorStop(0, palette.top);
  irisGrad.addColorStop(0.46, palette.mid);
  irisGrad.addColorStop(0.82, palette.glow);
  irisGrad.addColorStop(1, palette.mid);
  c.fillStyle = irisGrad;
  c.beginPath();
  c.ellipse(x, iy, irx, iry, 0, 0, Math.PI * 2);
  c.fill();

  // Deep glossy top lid shadow inside iris.
  c.fillStyle = "rgba(22, 12, 10, 0.34)";
  c.beginPath();
  c.ellipse(x, iy - iry * 0.56, irx * 1.15, iry * 0.65, 0, 0, Math.PI * 2);
  c.fill();

  // Warm luminous crescent bounce at the bottom of the iris.
  c.save();
  c.globalAlpha = female ? 0.72 : 0.56;
  c.fillStyle = palette.glow;
  c.beginPath();
  c.ellipse(x, iy + iry * 0.44, irx * 0.66, iry * 0.36, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Crisp pupil.
  ellipse(c, x, iy + 1.5 * size, irx * 0.47, iry * 0.47, palette.pupil);

  // Subtle iris outer ring for definition.
  stroke(c, 2.2 * size, palette.top);
  c.beginPath();
  c.ellipse(x, iy, irx, iry, 0, 0, Math.PI * 2);
  c.stroke();

  // Catchlights (classic dual glossy highlights + optional sparkle star).
  c.save();
  c.translate(x - 14 * size, cy - 14 * size);
  c.rotate(-0.35);
  ellipse(c, 0, 0, 11.8 * size, 9.2 * size, "#ffffff");
  c.restore();
  ellipse(c, x + 14.5 * size, cy + 16.5 * size, 5.8 * size, 5.2 * size, "rgba(255, 255, 255, 0.94)");
  ellipse(c, x + 12.5 * size, cy - 19 * size, 3.4 * size, 3.4 * size, "rgba(255, 255, 255, 0.80)");
  if (star) {
    drawSparkleStar(c, x + 2 * size, iy + 11 * size, 12 * size, "#fffdf0");
  }

  // Optional half-lid crop (for sleepy / cool expressions).
  if (halfLid > 0) {
    const lidY = cy - ry + ry * 2 * halfLid;
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#000";
    c.fillRect(x - rx - 8, cy - ry - 8, rx * 2 + 16, lidY - (cy - ry - 8));
  }
  c.restore();

  // 3. Soft faint lower contour (never a harsh thick circle underneath!).
  if (halfLid < 0.55) {
    stroke(c, 2.4 * size, "rgba(74, 44, 36, 0.28)");
    c.beginPath();
    c.ellipse(x, cy, rx * 0.97, ry * 0.98, 0, Math.PI * 0.2, Math.PI * 0.8);
    c.stroke();
  }

  // 4. Sculpted upper eyelash arch (tapered, thick and expressive).
  if (halfLid > 0) {
    const lidY = cy - ry + ry * 2 * halfLid;
    stroke(c, (female ? 7.2 : 6.6) * size, INK);
    c.beginPath();
    c.moveTo(x - rx * 1.04, lidY + 2 * size);
    c.quadraticCurveTo(x, lidY - 4 * size, x + rx * 1.04, lidY + 1 * size);
    c.stroke();
  } else {
    c.save();
    c.fillStyle = INK;
    c.beginPath();
    // Outer upper curve of the lash line.
    const startA = Math.PI * 1.04;
    const endA = Math.PI * 1.96;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      const outerBoost = (out > 0 ? t : 1 - t) * (female ? 4.8 : 2.2);
      const thick = (Math.sin(t * Math.PI) * (female ? 9.5 : 8.2) + outerBoost) * size;
      const px = x + Math.cos(a) * (rx + thick * 0.45);
      const py = cy + Math.sin(a) * (ry + thick * 0.85) - 1.5 * size;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      const px = x + Math.cos(a) * (rx - 1.2 * size);
      const py = cy + Math.sin(a) * (ry - 1.8 * size);
      c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();

    // Soft double-eyelid crease line above the eye.
    stroke(c, (female ? 2.5 : 2.0) * size, "rgba(115, 72, 58, 0.34)");
    c.beginPath();
    c.ellipse(x, cy - 5 * size, rx * 0.86, ry * 0.96, 0, Math.PI * 1.18, Math.PI * 1.82);
    c.stroke();
  }

  // 5. Delicate curved outer eyelashes for female / sweet expressions.
  if (lashes) {
    c.save();
    c.fillStyle = INK;
    const ly = halfLid > 0 ? cy - ry + ry * 2 * halfLid + 1 * size : cy - ry * 0.34;
    const lx = x + out * rx * 0.95;
    // Primary wing lash.
    c.beginPath();
    c.moveTo(lx - out * 3 * size, ly - 5 * size);
    c.quadraticCurveTo(lx + out * 12 * size, ly - 8 * size, lx + out * 20 * size, ly - 17 * size);
    c.quadraticCurveTo(lx + out * 11 * size, ly - 1 * size, lx - out * 1 * size, ly + 3.5 * size);
    c.closePath();
    c.fill();
    // Secondary subtle lower-outer flick.
    c.beginPath();
    c.moveTo(lx + out * 1 * size, ly + 6 * size);
    c.quadraticCurveTo(lx + out * 10 * size, ly + 5 * size, lx + out * 15 * size, ly - 2 * size);
    c.quadraticCurveTo(lx + out * 8 * size, ly + 9 * size, lx, ly + 10 * size);
    c.closePath();
    c.fill();
    c.restore();
  }
}

/** Smooth tapered eyebrows (slimmer delicate arches for Nữ, crisp confident brows for Nam). */
export function drawBrows(c: Ctx, build: BodyBuild, lift = 0, tilt = 0) {
  const female = build === "female";
  c.save();
  c.fillStyle = female ? "rgba(74, 46, 36, 0.78)" : "rgba(48, 32, 26, 0.90)";
  const thickness = female ? 3.2 : 5.4;
  for (const side of [-1, 1]) {
    const x = 256 + side * EYE_DX;
    const x0 = x - 26 * side;
    const y0 = BROW_Y - lift + tilt * 10 + (female ? 2 : 0);
    const xm = x;
    const ym = BROW_Y - lift - (female ? 11 : 8);
    const x1 = x + 28 * side;
    const y1 = BROW_Y - lift - tilt * 9 + 4;
    c.beginPath();
    c.moveTo(x0, y0 - thickness * 0.55);
    c.quadraticCurveTo(xm, ym - thickness, x1, y1 - thickness * 0.25);
    c.quadraticCurveTo(x1 + side * 2, y1 + thickness * 0.25, x1, y1 + thickness * 0.35);
    c.quadraticCurveTo(xm, ym + thickness * 0.45, x0, y0 + thickness * 0.65);
    c.quadraticCurveTo(x0 - side * 2, y0, x0, y0 - thickness * 0.55);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** Soft rosy peach gradient blush + cute subtle anime cheek hatch strokes. */
export function drawCheeks(c: Ctx, build: BodyBuild, strength = 0.38) {
  const female = build === "female";
  const boost = female ? strength * 1.15 : strength * 0.75;
  for (const side of [-1, 1]) {
    const x = 256 + side * CHEEK_DX;
    const g = c.createRadialGradient(x, CHEEK_Y, 4, x, CHEEK_Y, 44);
    g.addColorStop(0, `rgba(255, 128, 138, ${Math.min(0.68, boost)})`);
    g.addColorStop(0.55, `rgba(255, 148, 144, ${Math.min(0.36, boost * 0.52)})`);
    g.addColorStop(1, "rgba(255, 148, 144, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, CHEEK_Y, 44, 30, 0, 0, Math.PI * 2);
    c.fill();

    // Cute soft diagonal blush lines (matching concept art).
    if (boost >= 0.24) {
      stroke(c, female ? 2.4 : 2.0, `rgba(235, 102, 118, ${Math.min(0.45, boost * 0.78)})`);
      for (const offset of [-10, 0, 10]) {
        c.beginPath();
        c.moveTo(x + offset - 3, CHEEK_Y + 6);
        c.lineTo(x + offset + 3, CHEEK_Y - 5);
        c.stroke();
      }
    }
  }
}

/** Barely-there adorable anime chibi dot-nose for minimal-nose mode. */
export function drawMinimalNose(c: Ctx) {
  c.save();
  // Soft tiny shadow crescent + warm tip dot right between the cheeks.
  c.fillStyle = "rgba(164, 98, 78, 0.42)";
  c.beginPath();
  c.ellipse(256, 247, 5.2, 2.8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(255, 250, 246, 0.55)";
  c.beginPath();
  c.ellipse(255, 244.5, 3.2, 1.8, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
