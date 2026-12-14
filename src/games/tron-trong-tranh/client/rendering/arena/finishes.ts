import * as T from "three";
import type { Finish } from "../../../logic/maps/geometry";

export function pattern(kind: Finish) {
  const canvas = document.createElement("canvas");
  const n = kind === "pixel" ? 16 : 256;
  canvas.width = canvas.height = n;
  const c = canvas.getContext("2d")!;
  let seed = 913;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = kind === "crate" ? "#cd803e" : "white";
  c.fillRect(0, 0, n, n);
  if (kind === "wood" || kind === "crate") {
    const size = kind === "wood" ? 32 : 64;
    for (let i = 0; i < n; i += size) {
      c.fillStyle = "rgba(66,27,16," + rand() * 0.15 + ")";
      c.fillRect(0, i, n, size);
      c.fillStyle = "#1f08035e";
      c.fillRect(0, i, n, 2);
      c.fillRect(rand() * n, i, 1.7, size);
    }
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = rand() < 0.4 ? "#ffecd32b" : "#38190514";
      c.fillRect(rand() * n, rand() * n, rand() * 75, 1.1);
    }
    if (kind === "crate") {
      for (const [width, color] of [
        [36, "#672d1a"],
        [24, "#eda158"],
      ] as const) {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.strokeRect(12, 12, 232, 232);
        c.stroke(new Path2D("M24 24L232 232M232 24L24 232"));
      }
      c.fillStyle = "#42212a";
      for (const x of [15, 241])
        for (const y of [15, 241]) {
          c.beginPath();
          c.arc(x, y, 5, 0, 7);
          c.fill();
        }
    }
  } else if (kind === "roof" || kind === "paper" || kind === "tile") {
    const step = kind === "roof" ? 32 : kind === "paper" ? 64 : 128;
    for (let x = 0; x < n; x += step)
      for (let y = 0; y < n; y += kind === "roof" ? 84 : step) {
        c.fillStyle =
          kind === "paper"
            ? "#64332a"
            : kind === "roof"
              ? "#818297"
              : "#dac9ab";
        c.fillRect(x, y, kind === "paper" ? 6 : 3, 128);
        c.fillRect(x, y, step, kind === "paper" ? 5 : 3);
        if (kind === "roof") {
          c.fillStyle = "#3132505e";
          c.fillRect(x + 4, y, 9, 84);
        }
      }
  }
  for (let i = 0; i < (n === 16 ? 260 : 5400); i++) {
    c.fillStyle = "rgba(12,6,1," + rand() * (n === 16 ? 0.19 : 0.08) + ")";
    c.fillRect(
      Math.floor(rand() * n),
      Math.floor(rand() * n),
      n === 16 ? 1 : 2,
      n === 16 ? 1 : 2,
    );
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  if (n === 16) texture.magFilter = T.NearestFilter;
  return texture;
}
