import { cell, key, indexSurface } from "./surface-index";
import { brushRadius } from "./brush";
import type { BufferGeometry } from "three";
import { blank, area, decode, type Sample } from "../../logic/paint/skin";

const cache = new Map<BufferGeometry, ReturnType<typeof indexSurface>>();

export function releaseSurface(g: BufferGeometry) {
  cache.delete(g);
}
function stroke(
  g: BufferGeometry,
  data: Uint8Array,
  a: Sample,
  b: Sample,
  r: number,
  rgb: number,
) {
  let index = cache.get(g);
  if (!index) {
    if (cache.size >= 4) cache.delete(cache.keys().next().value!);
    index = indexSurface(g);
    cache.set(g, index);
  }
  const { points, bins } = index;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  const length = dx * dx + dy * dy + dz * dz || 1;
  const outer = r + 0.002;
  for (
    let x = cell(Math.min(a.x, b.x) - outer);
    x <= cell(Math.max(a.x, b.x) + outer);
    x++
  )
    for (
      let y = cell(Math.min(a.y, b.y) - outer);
      y <= cell(Math.max(a.y, b.y) + outer);
      y++
    )
      for (
        let z = cell(Math.min(a.z, b.z) - outer);
        z <= cell(Math.max(a.z, b.z) + outer);
        z++
      ) {
        const bin = bins.get(key(x, y, z));
        if (!bin) continue;
        for (const i of bin) {
          const px = points[3 * i] - a.x,
            py = points[3 * i + 1] - a.y,
            pz = points[3 * i + 2] - a.z;
          const t = Math.max(
            0,
            Math.min(1, (px * dx + py * dy + pz * dz) / length),
          );
          const d =
            (px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2;
          if (d >= outer * outer) continue;
          const alpha = d <= r * r ? 1 : (outer - Math.sqrt(d)) / 0.002;
          const mask = i * 4 + 3;
          data[mask] = Math.round(data[mask] + alpha * (255 - data[mask]));
          for (let c = 0; c < 3; c++) {
            const k = i * 4 + c;
            data[k] = Math.round(
              data[k] + alpha * (((rgb >>> (16 - c * 8)) & 255) - data[k]),
            );
          }
        }
      }
}
export function surfacePaint(geometry: (pose: number) => BufferGeometry) {
  const data = new Uint8Array(area * 6 * 4);
  // One lossless RGBA checkpoint per large drawing. Never re-rasterize
  // its prefix on ordinary undos. Keep the last sample for continuous lines.
  const interval = 11200;
  let base:
    | {
        pixels: Uint8Array;
        prefix: string;
        pose: number;
        color: number;
        r: number;
        previous: Sample;
      }
    | undefined;
  let last = "",
    pose = 0,
    color = 0,
    r = 0,
    previous: Sample | undefined;
  function sync(skin: string) {
    if (last === skin) return false;
    let i = last.length;
    const append = last.length > 0 && skin.startsWith(last);
    if (!append && base && skin.startsWith(base.prefix)) {
      data.set(base.pixels);
      i = base.prefix.length;
      ({ pose, color, r, previous } = base);
    } else if (!append) {
      base = undefined;
      const bare = skin.startsWith(blank);
      const rgb = bare ? 0xffffff : parseInt(skin.slice(0, 6), 16);
      for (i = 0; i < data.length; i += 4) {
        data[i] = rgb >>> 16;
        data[i + 1] = rgb >>> 8;
        data[i + 2] = rgb;
        data[i + 3] = bare ? 0 : 255;
      }
      i = 6;
      previous = undefined;
    }
    while (i < skin.length) {
      if (skin[i] === ".") {
        pose = parseInt(skin[i + 1], 36);
        r = brushRadius(parseInt(skin.slice(i + 2, i + 4), 16));
        color = parseInt(skin.slice(i + 4, i + 10), 16);
        previous = undefined;
        i += 10;
      }
      const point = decode(skin, i);
      stroke(geometry(pose), data, previous ?? point, point, r, color);
      previous = point;
      i += 6;
      if (i - (base?.prefix.length ?? 0) >= interval) {
        const pixels = base?.pixels ?? new Uint8Array(data.length);
        pixels.set(data);
        base = {
          pixels,
          prefix: skin.slice(0, i),
          pose,
          color,
          r,
          previous: point,
        };
      }
    }
    last = skin;
    return true;
  }
  function palette(skin: string, pose: number) {
    sync(skin);
    const [base, ...strokes] = skin.split(".");
    if (!strokes.length)
      return [base === blank ? 0xffffff : parseInt(base, 16)];
    // Count only painted texels on the current model, ignoring UV padding and blended edges.
    const colors = new Map<number, number>();
    if (base !== blank) colors.set(parseInt(base, 16), 0);
    for (const line of strokes) colors.set(parseInt(line.slice(3, 9), 16), 0);
    const model = geometry(pose);
    const surface = cache.get(model) ?? indexSurface(model);
    for (const bin of surface.bins.values())
      for (const i of bin) {
        const k = i * 4;
        if (!surface.used[i] || data[k + 3] < 250) continue;
        const rgb = data[k] * 65536 + data[k + 1] * 256 + data[k + 2];
        const n = colors.get(rgb);
        if (n !== undefined) colors.set(rgb, n + 1);
      }
    const found = [...colors]
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([rgb]) => rgb);
    return found.length ? found : [parseInt(strokes.at(-1)!.slice(3, 9), 16)];
  }
  return { data, sync, palette };
}
