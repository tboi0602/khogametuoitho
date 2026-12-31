import * as T from "three";
import { seeded } from "../../../../logic/levels/seeded";
import type { SchoolWind } from "./school-wind";

export type SprigKind = "broadleaf" | "pinnate" | "blossom";

/** Draws a broad paddle-shaped obovate leaf (narrow petiole, wide rounded tip — authentic Terminalia catappa!). */
function drawObovateLeaf(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
  vein: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  // Narrow base expanding into broad rounded spoon-like bàng tip
  c.bezierCurveTo(len * 0.28, -wid * 0.42, len * 0.78, -wid * 1.15, len, 0);
  c.bezierCurveTo(len * 0.78, wid * 1.15, len * 0.28, wid * 0.42, 0, 0);
  c.closePath();
  c.fill();
  // Crisp pale central midrib + subtle side veins
  c.strokeStyle = vein;
  c.lineWidth = Math.max(1.1, wid * 0.09);
  c.beginPath();
  c.moveTo(len * 0.04, 0);
  c.lineTo(len * 0.88, 0);
  for (const t of [0.35, 0.58, 0.76]) {
    c.moveTo(len * t, 0);
    c.lineTo(len * (t + 0.14), -wid * 0.55);
    c.moveTo(len * t, 0);
    c.lineTo(len * (t + 0.14), wid * 0.55);
  }
  c.stroke();
  c.restore();
}

function drawLeaf(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
  vein: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.28, -wid, len * 0.78, -wid * 0.94, len, 0);
  c.bezierCurveTo(len * 0.78, wid * 0.94, len * 0.28, wid, 0, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = vein;
  c.lineWidth = Math.max(1.0, wid * 0.085);
  c.beginPath();
  c.moveTo(len * 0.06, 0);
  c.lineTo(len * 0.86, 0);
  c.stroke();
  c.restore();
}

/**
 * Authentic Vietnamese Cây Bàng (Terminalia catappa) rosette clusters matching real photography:
 * branching dark woody twigs ending in 7-8 broad paddle-shaped leaves radiating in sunlit rosettes,
 * with bright fresh yellow-green tip rosettes layered over deeper shaded inner rosettes & open air gaps!
 */
function paintBroadleaf(c: CanvasRenderingContext2D, size: number) {
  const rng = seeded(4117);
  // Crooked dark horizontal-forking bàng twigs clearly visible through open leaf gaps
  c.strokeStyle = "#4d3c2b";
  c.lineCap = "round";
  c.lineWidth = Math.max(3, size * 0.017);
  c.beginPath();
  c.moveTo(size * 0.5, size * 0.92);
  c.quadraticCurveTo(size * 0.45, size * 0.62, size * 0.52, size * 0.24);
  c.moveTo(size * 0.48, size * 0.68);
  c.quadraticCurveTo(size * 0.34, size * 0.56, size * 0.2, size * 0.46);
  c.moveTo(size * 0.5, size * 0.6);
  c.quadraticCurveTo(size * 0.68, size * 0.52, size * 0.81, size * 0.42);
  c.moveTo(size * 0.49, size * 0.4);
  c.lineTo(size * 0.3, size * 0.24);
  c.moveTo(size * 0.51, size * 0.38);
  c.lineTo(size * 0.72, size * 0.22);
  c.stroke();

  // Realistic PBR leaf reflectance (deep shaded inner green -> rich sunlit olive-lime) so ACES Filmic never washes out to white!
  const innerTones = ["#305224", "#3b602a", "#466e30"];
  const sunlitTones = ["#588532", "#69973a", "#7ba642", "#4e7a2d"];

  // 8 distinct circular obovate leaf rosettes radiating from branching dark twigs
  const rosettes: [number, number, number, boolean][] = [
    [0.34, 0.64, 0.145, false],
    [0.66, 0.63, 0.145, false],
    [0.5, 0.52, 0.16, false],
    [0.2, 0.45, 0.14, true],
    [0.8, 0.42, 0.14, true],
    [0.32, 0.25, 0.145, true],
    [0.68, 0.24, 0.145, true],
    [0.5, 0.22, 0.15, true],
  ];

  for (const [cx, cy, spread, bright] of rosettes) {
    const count = 7 + (rng() > 0.5 ? 1 : 0);
    const a0 = rng() * Math.PI * 2;
    const palette = bright ? sunlitTones : innerTones;
    for (let k = 0; k < count; k++) {
      const a = a0 + (k * Math.PI * 2) / count + (rng() - 0.5) * 0.26;
      const len = size * spread * (0.76 + rng() * 0.42);
      const wid = len * (0.38 + rng() * 0.1);
      const fill = palette[Math.floor(rng() * palette.length)];
      drawObovateLeaf(c, cx * size, cy * size, len, wid, a, fill, bright ? "#b4d67855" : "#89b05a40");
    }
    // Tiny dark woody bud eye at rosette center
    c.fillStyle = "#594832";
    c.beginPath();
    c.arc(cx * size, cy * size, size * 0.012, 0, Math.PI * 2);
    c.fill();
  }
}

function paintPinnate(c: CanvasRenderingContext2D, size: number) {
  const rng = seeded(8321);
  const cx = size * 0.5,
    cy = size * 0.88;
  const tones = ["#466d2e", "#557f36", "#66913e", "#77a146", "#89b04e"];

  for (let f = 0; f < 9; f++) {
    const baseAngle = -Math.PI * 0.5 + (f - 4) * 0.3 + (rng() - 0.5) * 0.12;
    const len = size * (0.62 + (4 - Math.abs(f - 4)) * 0.065 + rng() * 0.07);
    const sx = cx + (f - 4) * (size * 0.016);
    const sy = cy - Math.abs(f - 4) * (size * 0.022);
    const ex = sx + Math.cos(baseAngle) * len;
    const ey = sy + Math.sin(baseAngle) * len;

    c.strokeStyle = "#768c55";
    c.lineWidth = Math.max(1.8, size * 0.007);
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(ex, ey);
    c.stroke();

    const pairs = 11;
    for (let p = 1; p <= pairs; p++) {
      const t = p / (pairs + 0.5);
      const px = sx + (ex - sx) * t;
      const py = sy + (ey - sy) * t;
      const env = Math.sin(t * Math.PI);
      const leafLen = size * (0.055 + env * 0.095);
      const leafWid = leafLen * 0.31;
      for (const side of [-1, 1]) {
        const a = baseAngle + side * (1.1 - t * 0.22) + (rng() - 0.5) * 0.12;
        const tone = tones[Math.min(tones.length - 1, Math.floor(t * 3 + rng() * 2.4))];
        drawLeaf(c, px, py, leafLen, leafWid, a, tone, "#ffffff33");
      }
    }
  }
}

function paintBlossom(c: CanvasRenderingContext2D, size: number) {
  const rng = seeded(6029);
  c.strokeStyle = "#5c6d43";
  c.lineWidth = Math.max(2.5, size * 0.01);
  c.beginPath();
  c.moveTo(size * 0.5, size * 0.92);
  c.lineTo(size * 0.5, size * 0.28);
  c.moveTo(size * 0.5, size * 0.62);
  c.lineTo(size * 0.24, size * 0.36);
  c.moveTo(size * 0.5, size * 0.56);
  c.lineTo(size * 0.76, size * 0.34);
  c.stroke();

  const shades = ["#d4cfc9", "#e6e1db", "#f3efea", "#ffffff", "#ddd8d0"];
  for (let i = 0; i < 34; i++) {
    const rad = Math.sqrt(rng()) * size * 0.42;
    const ang = rng() * Math.PI * 2;
    const bx = size * 0.5 + Math.cos(ang) * rad;
    const by = size * 0.47 + Math.sin(ang) * rad * 0.88;
    const pr = size * (0.064 + rng() * 0.048);
    const rot0 = rng() * Math.PI;
    for (let k = 0; k < 5; k++) {
      const a = rot0 + (k * Math.PI * 2) / 5;
      const shade = shades[(i + k) % shades.length];
      drawLeaf(c, bx, by, pr, pr * 0.56, a, shade, "#ffffff48");
    }
    c.fillStyle = "#fff1b8";
    c.beginPath();
    c.arc(bx, by, pr * 0.22, 0, Math.PI * 2);
    c.fill();
  }
}

export function foliageCardMaterial(kind: SprigKind, wind: SchoolWind, anisotropy = 8) {
  if (typeof document === "undefined") {
    return new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.82, vertexColors: true });
  }
  // 512x512 shared across all trees keeps distant foliage crisp & smooth with 8x AF + trilinear mipmaps.
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (kind === "broadleaf") paintBroadleaf(ctx, size);
  else if (kind === "pinnate") paintPinnate(ctx, size);
  else paintBlossom(ctx, size);

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.minFilter = T.LinearMipmapLinearFilter;

  const mat = new T.MeshStandardMaterial({
    map,
    alphaTest: 0.42,
    side: T.DoubleSide,
    roughness: kind === "blossom" ? 0.78 : 0.9,
    metalness: 0,
    vertexColors: true,
  });

  mat.customProgramCacheKey = () => "school-sprig-" + kind;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      // Subtle warm sunlit leaf translucency without washing out green saturation
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.035, 0.05, 0.015);
    `,
    );
  };
  wind.bind(mat, "canopy");
  return mat;
}
