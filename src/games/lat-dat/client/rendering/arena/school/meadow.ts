import { BufferGeometry, Float32BufferAttribute } from "three";
import { seeded } from "../../../../logic/levels/seeded";
import type { CampusMesh } from "./campus-mesh";

// Curved, tapered shoots share one instanced mesh. Tips catch more light than roots.
export function grassTuft() {
  const g = new BufferGeometry(),
    verts: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const r = seeded(187);
  // 4 curved blades x 2 segments = 16 tris (3.4x lighter than 54 tris across thousands of lawn tufts!)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + r() * 0.6,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const offset = r() * 0.28,
      h = 0.5 + r() * 0.68,
      bend = 0.24 + r() * 0.48;
    const index = verts.length / 3;
    for (const [t, width] of [
      [0, 0.056],
      [0.56, 0.044],
      [1, 0.002],
    ]) {
      const d = offset + t * t * bend,
        l = 0.42 + t * 0.85;
      for (const s of [-1, 1]) {
        verts.push(dx * d - dz * width * s, h * t, dz * d + dx * width * s);
        colors.push(l, l * 1.03, l * 0.87);
      }
    }
    for (let n = index; n < index + 4; n += 2) indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  g.setAttribute("position", new Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function meadowPaint(c: CanvasRenderingContext2D, patch: boolean) {
  const r = seeded(47401),
    size = 512;
  c.fillStyle = patch ? "#889e51" : "#739541";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i++) {
    const x = r() * size,
      y = r() * size,
      d = r() * 62 + 12;
    const grad = c.createRadialGradient(x, y, 0, x, y, d);
    grad.addColorStop(0, ["#bacc5b57", "#445e323f", "#3f712f66", "#a1b64b38"][i % 4]);
    grad.addColorStop(1, "#73954100");
    c.fillStyle = grad;
    c.fillRect(x - d, y - d, d * 2, d * 2);
  }
  for (let i = 0; i < 24000; i++) {
    const x = r() * size,
      y = r() * size;
    c.fillStyle = i % 2 ? "#203b1733" : "#e1e6894b";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + r() * 4 - 2, y - r() * 5);
    c.lineTo(x + 1.5, y + 1.5);
    c.fill();
  }
  const data = c.getImageData(0, 0, size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i / size) * 2 - 1,
        v = (j / size) * 2 - 1;
      const edge = patch ? (0.86 - Math.hypot(u, v)) * 4 : (v + 0.84) * 5;
      if (edge > 1.5) continue;
      const ripple =
        0.33 * Math.sin(13 * u - 2 * v) + 0.18 * Math.sin(37 * u + 28 * v) + 0.09 * Math.sin(111 * u - 97 * v);
      data.data[(j * size + i) * 4 + 3] = 255 * (edge + ripple + (r() - 0.5) * 0.56);
    }
  c.putImageData(data, 0, 0);
}

export function grassPatch(
  m: CampusMesh,
  r: () => number,
  x: number,
  z: number,
  w: number,
  d: number,
  patch: boolean,
  exclude?: (x: number, z: number) => boolean,
) {
  const mat = m.surface(patch ? "meadow-edge" : "meadow", 512, 512, (c) => meadowPaint(c, patch));
  mat.transparent = true;
  mat.depthWrite = false;
  m.face(mat, x, 0.018, z, w, d, 0, -Math.PI / 2);
  const colors = ["#6a963b", "#8fac50", "#97ae53", "#aac75d", "#699837"];
  for (let i = 0; i < w * d * (patch ? 2.2 : 1.0); i++) {
    const u = r() - 0.5,
      v = r() - 0.5;
    if (patch ? Math.hypot(u, v) > 0.4 + 0.065 * r() : v < -0.405 - 0.05 * r()) continue;
    if (exclude?.(x + u * w, z + v * d)) continue;
    const t = 0.076 + r() * 0.153;
    m.grass(x + u * w, 0.009, z + v * d, t, r() * 6.28, colors[i % 5]);
  }
}
