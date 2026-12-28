import * as T from "three";

export const riders = {
  grab: { shell: "#00ae60", ink: "#ffffff", trim: "#075743", label: "Grab" },
  be: { shell: "#ffca16", ink: "#192e57", trim: "#192e57", label: "be" },
  sm: { shell: "#00c7cf", ink: "#ffffff", trim: "#005864", label: "XANH SM" },
};
export type Rider = keyof typeof riders;

// Rounded lettering in normalized coordinates. Both the curved helmet and
// the skinned jacket use the same triangles, without textures or more draws.
type Path = [number, number][];
const glyphs: Record<string, Path[]> = {
  G: [
    [
      [6, 8],
      [5, 9],
      [2, 9],
      [0, 7],
      [0, 2],
      [2, 0],
      [5, 0],
      [6, 1],
      [6, 4],
      [3.3, 4],
    ],
  ],
  r: [
    [
      [0, 0],
      [0, 4],
      [1, 6],
      [3, 6],
    ],
  ],
  a: [
    [
      [5.3, 0],
      [5.3, 4],
      [4, 6],
      [1.6, 6],
      [0, 4.4],
      [0, 1.6],
      [1.6, 0],
      [3.8, 0],
      [5.3, 1.6],
    ],
  ],
  b: [
    [
      [0, 9],
      [0, 2],
      [1.5, 0],
      [4, 0],
      [5.5, 1.8],
      [5.5, 4.2],
      [4, 6],
      [1.5, 6],
      [0, 4.3],
    ],
  ],
  e: [
    [
      [5.3, 0.8],
      [3.8, 0],
      [1.6, 0],
      [0, 1.6],
      [0, 4.4],
      [1.5, 6],
      [4, 6],
      [5.5, 4.5],
      [5.5, 3],
      [0.2, 3],
    ],
  ],
  X: [
    [
      [0, 9],
      [6, 0],
    ],
    [
      [0, 0],
      [6, 9],
    ],
  ],
  A: [
    [
      [0, 0],
      [3, 9],
      [6, 0],
    ],
    [
      [1, 3],
      [5, 3],
    ],
  ],
  N: [
    [
      [0, 0],
      [0, 9],
      [6, 0],
      [6, 9],
    ],
  ],
  H: [
    [
      [0, 0],
      [0, 9],
    ],
    [
      [6, 0],
      [6, 9],
    ],
    [
      [0, 4.5],
      [6, 4.5],
    ],
  ],
  S: [
    [
      [6, 8],
      [5, 9],
      [1.5, 9],
      [0, 7.5],
      [0, 6],
      [1.5, 4.5],
      [4.5, 4.5],
      [6, 3],
      [6, 1.5],
      [4.5, 0],
      [1, 0],
      [0, 1],
    ],
  ],
  M: [
    [
      [0, 0],
      [0, 9],
      [3.5, 4],
      [7, 9],
      [7, 0],
    ],
  ],
  "1": [
    [
      [0, 7],
      [2.5, 9],
      [2.5, 0],
    ],
    [
      [0, 0],
      [5, 0],
    ],
  ],
  "0": [
    [
      [0, 2],
      [0, 7],
      [2, 9],
      [4, 9],
      [6, 7],
      [6, 2],
      [4, 0],
      [2, 0],
      [0, 2],
      [0, 3],
    ],
  ],
};

function lettering(label: string) {
  const paths: Path[] = [];
  let width = 0;
  for (const c of label) {
    if (c === " ") {
      width += 2;
      continue;
    }
    for (const path of glyphs[c]) paths.push(path.map(([x, y]) => [x + width, y]));
    width += Math.max(...glyphs[c].flat().map(([x]) => x)) + 3;
  }
  width -= 3;
  const vertices: Path = [],
    indices: number[] = [];
  for (const stroke of paths) {
    // Long edges must follow the round shell instead of cutting through it.
    const path: Path = [stroke[0]];
    for (let i = 1; i < stroke.length; i++) {
      const [u, v] = stroke[i - 1],
        [x, y] = stroke[i];
      const steps = Math.ceil(Math.hypot(x - u, y - v) / 3);
      for (let j = 1; j <= steps; j++) path.push([u + ((x - u) * j) / steps, v + ((y - v) * j) / steps]);
    }
    const dirs = path.slice(1).map(([x, y], i) => new T.Vector2(x - path[i][0], y - path[i][1]).normalize());
    path.forEach(([x, y], i) => {
      const before = dirs[Math.max(0, i - 1)],
        after = dirs[Math.min(i, dirs.length - 1)];
      const m = before.clone().add(after).normalize();
      const radius = (label === "be" || label === "10" ? 1 : 0.82) / Math.max(0.48, m.dot(after));
      const cap = i === 0 ? -0.57 : i === path.length - 1 ? 0.57 : 0;
      const n = vertices.length;
      for (const s of [-1, 1])
        vertices.push([
          (x + m.x * cap - s * m.y * radius) / width - 0.5,
          (y + m.y * cap + s * m.x * radius - 4.5) / width,
        ]);
      if (i) indices.push(n - 2, n, n - 1, n - 1, n, n + 1);
    });
  }
  return { vertices, indices };
}
export const marks = { grab: lettering("Grab"), be: lettering("be"), sm: lettering("XANH SM"), ten: lettering("10") };
