import * as T from "three";
import { panels } from "../../../logic/maps/gallery";
import type { Scenery } from "./scenery";

// Keep broad fields of pigment around the bottom third for full-height camouflage.
function painting(index: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 576;
  const c = canvas.getContext("2d")!;
  function path(color: string, d: string) {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  }
  function disc(color: string, x: number, y: number, r: number) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  const palettes = [
    [
      "#ffc474",
      "#ff6240",
      "#e44a38",
      "#ac3046",
      "#433252",
      "#143948",
      "#126363",
    ],
    [
      "#172351",
      "#fcdd96",
      "#4a438b",
      "#355f95",
      "#2b8999",
      "#132047",
      "#106572",
    ],
    [
      "#ffe1ae",
      "#f2483b",
      "#e6aa39",
      "#317378",
      "#123d53",
      "#c83233",
      "#1b5754",
    ],
    [
      "#77cace",
      "#fff7dc",
      "#3eaca2",
      "#317f96",
      "#173c65",
      "#205071",
      "#61c5af",
    ],
    [
      "#ee968e",
      "#ffeeab",
      "#df6b7d",
      "#ac4074",
      "#823868",
      "#512749",
      "#24324b",
    ],
    [
      "#ffdaa3",
      "#ed522d",
      "#e89f47",
      "#e05936",
      "#9f3441",
      "#30375b",
      "#1b777d",
    ],
  ];
  const [sky, sun, far, mid, close, ink, green] = palettes[index];
  rect(sky, 0, 0, 1024, 576);
  if (index === 2 || index === 5) {
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      rect([sun, green, ink, far][i], x, 288, 256, 288);
      disc([ink, far, sun, mid][i], x + 128, 164, 126);
    }
    path(sky, "M0 576L256 288L512 576ZM512 288L768 576L1024 288Z");
    disc(close, 256, 288, 75);
    disc(green, 768, 288, 75);
    for (let i = 0; i < 5; i++) rect(sky, 580 + i * 16, 28, 6, 244);
  } else {
    if (index === 1)
      for (let i = 0; i < 135; i++)
        disc("#fff1c4", (i * 337) % 1024, (i * i * 23) % 278, 1 + (i % 3));
    disc(sun, index === 3 ? 296 : 630, 169, 114);
    path(
      far,
      "M-5 220 L164 88 L345 246 L463 160 L600 277 L850 68 L1030 190 V580 H-5Z",
    );
    path(
      mid,
      "M-5 334 Q140 95 452 299 Q540 362 760 248 Q980 120 1030 270 V580 H-5Z",
    );
    path(
      close,
      "M-5 355 Q248 202 519 332 Q640 405 850 281 L1030 226 V580 H-5Z",
    );
    rect(index === 3 ? green : mid, 0, 354, 1024, 222);
    for (let i = 0; i < 80; i++)
      rect(
        i % 4 ? "#ffffff48" : sun,
        607 + Math.sin(i * 37) * i,
        355 + i * 1.7,
        45 + Math.sin(i * 19) * 34,
        2.5,
      );
    path(green, "M0 306 Q130 272 384 413 L670 576 H0Z");
    path(ink, "M1024 325 Q875 305 820 412 Q760 468 460 576 H1024Z");
    if (index === 3) {
      path(
        ink,
        "M0 480C80 170 302 118 395 298 Q249 220 218 367 Q175 501 533 576H0Z",
      );
      path(
        sun,
        "M0 398 Q226 40 398 298 Q317 222 228 301 Q224 241 177 293 Q142 280 0 460Z",
      );
    } else {
      for (const x of [33, 130, 181, 848, 927, 987]) {
        const y = 60 + ((x * 17) % 118);
        for (let i = 0; i < 5; i++) {
          const half = 24 + i * 12;
          c.beginPath();
          c.moveTo(x, y + i * 38);
          c.lineTo(x - half, y + 92 + i * 38);
          c.lineTo(x + half, y + 92 + i * 38);
          c.fillStyle = ink;
          c.fill();
        }
        rect(ink, x - 6, y + 192, 12, 142);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = 345 + 34 * i,
        y = 72 + Math.sin(i * 2) * 25;
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x - 12, y);
      c.quadraticCurveTo(x, y, x, y + 7);
      c.quadraticCurveTo(x + 2, y, x + 12, y);
      c.stroke();
    }
  }
  for (let i = 0; i < 18000; i++)
    rect(
      i % 2 ? "#fff5d70b" : "#230f2209",
      (i * 311) % 1024,
      (i * i * 7) % 577,
      4 + (i % 15),
      1 + (i % 2),
    );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}
export function exhibition(room: T.Group, { box, beam }: Scenery) {
  const art = Array.from({ length: 6 }, (_, i) => painting(i));
  for (let i = 0; i < panels.length; i++) {
    const [x, z, w, h] = panels[i];
    for (const s of [-1, 1]) {
      const canvas = new T.Mesh(
        new T.PlaneGeometry(w, h),
        art[(i + (s < 0 ? 3 : 0)) % 6],
      );
      canvas.rotation.y = s > 0 ? 0 : Math.PI;
      canvas.position.set(x, 0.08 + h / 2, z + s * 0.123);
      room.add(canvas);
      beam([x - w / 2, 5.24, z + s], [x + w / 2, 5.24, z + s], 0.044, 0x352528);
      for (const a of [-1, 0, 1]) {
        const dx = x + a * w * 0.36;
        beam([dx, 5.25, z + s], [dx, 4.99, z + s * 0.87], 0.133, 0x292431);
        beam(
          [dx, 4.99, z + s * 0.87],
          [dx, 4.95, z + s * 0.85],
          0.128,
          0xfff5b7,
        );
      }
    }
  }
  for (const x of [-12, -6, 0, 6, 12]) {
    box(x, 5.53, 0, 0.21, 0.12, 26, 0x814731);
    box(x, 5.45, 0, 0.08, 0.04, 26, 0xffecc2);
  }
  for (const z of [-12, -6, 0, 6, 12]) box(0, 5.5, z, 32, 0.13, 0.24, 0xac7446);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const canvas = new T.Mesh(
        new T.PlaneGeometry(4.55, 2.9),
        art[(i + 2) % 6],
      );
      canvas.rotation.y = (-s * Math.PI) / 2;
      canvas.position.set(s * 15.995, 1.62, (i - 2) * 5);
      room.add(canvas);
    }
    for (const y of [0.12, 4.8]) box(0, y, s * 12.91, 32, 0.17, 0.15, 0xddac52);
  }
}
