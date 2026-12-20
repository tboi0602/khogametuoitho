import * as T from "three";

/**
 * A procedural surface before it becomes textures. Albedo is a multiplier
 * around 1 because box vertex colours tint it; height drives the normal map
 * and cavity occlusion; rough is the roughness per pixel.
 */
export type Layer = {
  size: number;
  albedo: Float32Array;
  height: Float32Array;
  rough: Float32Array;
  /** Normal map strength: how deep the height field reads. */
  bump: number;
  metal: number;
};

export function layer(size: number, rough: number, bump = 2, metal = 0): Layer {
  const n = size * size;
  return {
    size,
    albedo: new Float32Array(n * 3).fill(1),
    height: new Float32Array(n).fill(0.5),
    rough: new Float32Array(n).fill(rough),
    bump,
    metal,
  };
}

export function shade(s: Layer, i: number, k: number) {
  s.albedo[i * 3] *= k;
  s.albedo[i * 3 + 1] *= k;
  s.albedo[i * 3 + 2] *= k;
}
export function tint(s: Layer, i: number, r: number, g: number, b: number) {
  s.albedo[i * 3] *= r;
  s.albedo[i * 3 + 1] *= g;
  s.albedo[i * 3 + 2] *= b;
}

/** Rasterise a canvas drawing; returns RGBA bytes. */
export function pixels(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.fillStyle = c.strokeStyle = "#fff";
  draw(c);
  return c.getImageData(0, 0, size, size).data;
}

/** Rasterise canvas drawing into a coverage mask (0..1 per pixel). */
export function mask(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const data = pixels(size, draw);
  const out = new Float32Array(size * size);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] / 255;
  return out;
}

function texture(data: Uint8Array, size: number, srgb: boolean) {
  const t = new T.DataTexture(data, size, size, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

export type Baked = { size: number; color: Uint8Array; normal: Uint8Array; orm: Uint8Array };

/** Albedo, tangent-space normal and packed occlusion/roughness/metalness bytes. */
export function bake(s: Layer): Baked {
  const { size, height, albedo } = s,
    n = size * size;
  const color = new Uint8Array(n * 4),
    normal = new Uint8Array(n * 4),
    orm = new Uint8Array(n * 4);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // Sobel slope, wrapping so the tile edges stay seamless.
      const dx =
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) -
        at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const dy =
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) -
        at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      const nx = -dx * s.bump,
        ny = -dy * s.bump,
        len = Math.hypot(nx, ny, 1);
      normal[i * 4] = byte((nx / len) * 0.5 + 0.5);
      normal[i * 4 + 1] = byte((ny / len) * 0.5 + 0.5);
      normal[i * 4 + 2] = byte(1 / len * 0.5 + 0.5);
      normal[i * 4 + 3] = 255;
      // Grooves below the mean surface collect dirt and see less sky.
      const cavity = 1 - 0.55 * Math.max(0, 0.5 - height[i]) * 2;
      const dirt = 0.55 + 0.45 * cavity;
      color[i * 4] = byte(albedo[i * 3] * dirt);
      color[i * 4 + 1] = byte(albedo[i * 3 + 1] * dirt);
      color[i * 4 + 2] = byte(albedo[i * 3 + 2] * dirt);
      color[i * 4 + 3] = 255;
      orm[i * 4] = byte(cavity);
      orm[i * 4 + 1] = byte(s.rough[i]);
      orm[i * 4 + 2] = byte(s.metal);
      orm[i * 4 + 3] = 255;
    }
  return { size, color, normal, orm };
}

/** Fresh GPU textures for baked bytes; one set per material so disposal is simple. */
export function upload(b: Baked) {
  return {
    map: texture(b.color, b.size, true),
    normalMap: texture(b.normal, b.size, false),
    orm: texture(b.orm, b.size, false),
  };
}
