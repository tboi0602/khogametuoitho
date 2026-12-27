import * as T from "three";
import { solidShapes, type Shapes } from "../../../solid-shapes";
import { RUSTLE_SECONDS, type Garden } from "../../../../../logic/solo/maps/orchard";

const greens = ["#20734b", "#37944a", "#66b541", "#97cc49"];
const bloom = ["#ff704d", "#fff6b4", "#ff9eb2"];

// Wind travels across the orchard, with a slower gust behind the main wave.
function breeze(time: number, x: number, z: number) {
  const wave = time * 1.45 - x * 0.24 - z * 0.11;
  return Math.sin(wave) * 0.073 + Math.sin(0.56 * wave + time * 0.37) * 0.035;
}

export function mangoGrove(s: Shapes, garden: Garden) {
  const plants = solidShapes();
  const heights = garden.trees.map(({ x, gold }) => gold ? 1.34 : Math.sin(x) * 0.29);
  garden.trees.forEach(({ x, z }, index) => {
    const y = heights[index];
    s.add(new T.CylinderGeometry(0.28, 0.5, 4 + y, 10, 1, true), "#885137", x, 2 + y / 2, z);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        dx = Math.cos(a),
        dz = Math.sin(a);
      s.add(
        new T.CylinderGeometry(0.1, 0.23, 2.75, 7, 1, true).rotateZ(-0.65),
        "#96603e",
        x + dx * 0.82,
        3.57 + y,
        z + dz * 0.82,
        -a,
      );
      // All trees share one crown geometry, independent of trunk height.
      if (index !== 0) continue;
      const shade = i % 3;
      plants.add(
        new T.SphereGeometry(1, 9, 6).scale(1.86, 1.2, 1.6),
        greens[shade],
        dx * 1.65,
        4.89 + shade * 0.29,
        dz * 1.65,
        a,
      );
      plants.add(
        new T.SphereGeometry(1, 8, 5).scale(1.44, 1.08, 1.46),
        greens[shade + 1],
        dx * 1.21,
        5.88 + shade * 0.33,
        dz * 1.21,
        a,
      );
    }
  });
  const model = plants.mesh();
  model.material.flatShading = false;
  const crowns = new T.InstancedMesh(model.geometry, model.material, garden.trees.length);
  crowns.castShadow = crowns.receiveShadow = true;
  crowns.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Static copies are only used to test whether a name is behind foliage.
  const blockers = new T.Group();
  garden.trees.forEach(({ x, z }, i) => {
    const crown = model.clone();
    crown.position.set(x, heights[i], z);
    // Break up repeated silhouettes without changing trunk or fruit contacts.
    crown.rotation.y = x * 1.73;
    crown.scale.set(1 + 0.15 * Math.sin(z), 1, 1 + 0.13 * Math.cos(x));
    crown.updateMatrix();
    blockers.add(crown);
    crowns.setMatrixAt(i, crown.matrix);
  });
  const sway = new T.Matrix4();
  const offsets = new Float32Array(garden.trees.length);
  let frame = -1;
  function update(rustles: readonly [number, number][], seconds: number, time: number) {
    const next = Math.floor(time * 30);
    if (frame === next) return offsets;
    frame = next;
    for (let i = 0; i < offsets.length; i++) {
      const { x, z } = garden.trees[i];
      offsets[i] = breeze(time, x, z);
    }
    for (const [i, at] of rustles) {
      const age = Math.max(0, seconds - at);
      const fade = Math.max(0, 1 - age / RUSTLE_SECONDS);
      offsets[i] += 0.36 * Math.sin(age * 21) * fade;
    }
    for (let i = 0; i < offsets.length; i++) {
      const dx = offsets[i];
      const base = blockers.children[i];
      sway.makeRotationZ(-dx * 0.065).multiply(base.matrix);
      sway.setPosition(base.position.x + dx * 0.67, base.position.y, base.position.z);
      crowns.setMatrixAt(i, sway);
    }
    crowns.instanceMatrix.needsUpdate = true;
    return offsets;
  }
  return { crowns, blockers, update };
}

// Curved blades fan out from a single root. Back faces share the same tint.
export function grassTuft(s: Shapes, x: number, z: number, seed: number) {
  for (let i = 0; i < 3; i++) {
    const h = 0.14 + ((seed + i) % 4) * 0.031;
    const points = [
      -0.032,
      0,
      0,
      0.032,
      0,
      0,
      -0.041,
      h * 0.68,
      0.05,
      0.032,
      0,
      0,
      0.041,
      h * 0.68,
      0.05,
      -0.041,
      h * 0.68,
      0.05,
      -0.041,
      h * 0.68,
      0.05,
      0.041,
      h * 0.68,
      0.05,
      0,
      h,
      0.178,
    ];
    const shape = new T.BufferGeometry();
    const back: number[] = [];
    for (let j = points.length - 3; j >= 0; j -= 3) back.push(points[j], points[j + 1], points[j + 2]);
    shape.setAttribute("position", new T.Float32BufferAttribute([...points, ...back], 3));
    shape.computeVertexNormals();
    s.add(shape, i % 2 ? "#8abc41" : "#71a83c", x, 0.015, z, seed * 2.4 + i * 2.09);
  }
}

// The tall row overlaps the world boundary. Only its inward face is visible.
export function boundaryShrubs(s: Shapes, x: number, z: number, w: number, d: number) {
  const across = w > d;
  const yaw = across ? 0 : -Math.sign(x) * Math.PI / 2;
  const n = Math.ceil(Math.max(w, d) / 3.35);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    const a = i * 2.4 + yaw;
    const radius = 2.85 + 0.38 * Math.cos(a);
    const height = 3.3 + 0.65 * Math.sin(a * 0.68) + 0.43 * Math.sin(a * 0.31);
    const u = x + w * t, v = z + d * t;
    const sun = i % 3 === 0;
    s.add(
      new T.SphereGeometry(1, 8, 5, -0.36, Math.PI + 0.72, 0, 1.69).scale(radius, height, 1.16),
      h => h > height * 0.68 ? (sun ? "#79bc55" : "#59a555") : sun ? "#448a4a" : "#327d52",
      u, 0.14, v, yaw,
    );
    // Stagger small, sunlit clumps along the foot of the taller vegetation.
    for (let j = 0; j < 2; j++) {
      const shift = j * 1.44 - 0.37 + Math.sin(a) * 0.33;
      const depth = 0.65 + Math.cos(a + j) * 0.22;
      s.add(
        new T.SphereGeometry(1, 7, 3, 0, 2 * Math.PI, 0, Math.PI / 2)
          .scale(1.39, 1.12 + 0.57 * Math.sin(a + j * 2), 0.92),
        h => h > 0.4 ? (j ? "#98c847" : "#72b74d") : "#4d9849",
        u + (across ? shift : -Math.sign(x) * depth), 0, v + (across ? depth : shift), yaw,
      );
    }
  }
}

// Overlap small rounded masses, lifting the centre and tapering into the grass.
export function gardenShrubs(plants: Shapes, garden: Garden) {
  for (const [x, z] of garden.hedges) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 15) * 1.42;
      const u = x + Math.sin(a) * r,
        v = z + Math.cos(a) * r;
      const y = 0.76 - 0.27 * r + 0.072 * Math.sin(i * 2.1);
      const tone = ["#3c9852", "#55a947", "#75bc46", "#2b914f"][i % 4];
      plants.add(new T.SphereGeometry(1, 8, 6).scale(0.66, 0.66, 0.61), tone, u, y, v);
      if (i % 2 === 0) {
        const petal = bloom[i % 3];
        for (let j = 0; j < 5; j++) {
          const b = j * Math.PI * 0.4;
          plants.add(
            new T.SphereGeometry(0.073, 5, 3).scale(1.1, 0.72, 1.1),
            petal,
            u + Math.cos(b) * 0.09,
            y + 0.665,
            v + Math.sin(b) * 0.09,
          );
        }
        plants.add(new T.SphereGeometry(0.06, 6, 4), "#ffe28c", u, y + 0.705, v);
      }
      for (const side of [-1, 1])
        plants.add(
          new T.SphereGeometry(1, 5, 4).scale(0.118, 0.267, 0.056).rotateZ(0.78 * side),
          side < 0 ? "#91cc46" : "#6db63d",
          u + 0.35 * Math.sin(a + side),
          y + 0.49,
          v + 0.35 * Math.cos(a + side),
          -a,
        );
    }
  }
}

// A curved rib on either side of the leaf gives palms a distinct drooping silhouette.
function frond(length: number, width: number) {
  const points: number[] = [];
  const along = (t: number, side: number) => [
    t * length,
    length * (t * 0.91 - t * t * 1.14) - (side ? 0.18 : 0),
    Math.sin(t * Math.PI) * width * side,
  ];
  for (let i = 0; i < 7; i++)
    for (const side of [-1, 1]) {
      const a = i / 7,
        b = (i + 1) / 7,
        edge = side * (i % 2 ? 0.85 : 1);
      const p = along(a, 0),
        q = along(b, 0),
        u = along(a, edge),
        v = along(b, edge);
      points.push(...p, ...q, ...u, ...q, ...v, ...u);
    }
  const leaf = new T.BufferGeometry();
  leaf.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  leaf.computeVertexNormals();
  return leaf;
}

export function coconutPalms(s: Shapes, garden: Garden) {
  const leaves = solidShapes();
  for (let i = 0; i < 10; i++) {
    leaves.add(frond(2.6 + (i % 3) * 0.46, 0.54).rotateZ((i % 2) * 0.42), greens[i % 4], 0, 0, 0, i * 2.4);
  }
  const model = leaves.mesh();
  model.material.side = T.DoubleSide;
  const tops = new T.InstancedMesh(model.geometry, model.material, garden.palms.length);
  tops.castShadow = tops.receiveShadow = true;
  tops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const bases = garden.palms.map(([x, h, z]) => {
    const slant = Math.sin(x) * 0.025;
    s.add(new T.CylinderGeometry(0.15, 0.35, h, 9).rotateZ(slant), "#ad7848", x, h / 2, z);
    const tip = x - Math.sin(slant) * h / 2;
    for (let i = 0; i < 5; i++) {
      s.add(new T.IcosahedronGeometry(0.31, 1), "#a8be3d",
        tip + Math.sin(i * 1.3) * 0.32, h - 0.48, z + Math.cos(i * 1.3) * 0.32);
    }
    return new T.Matrix4().makeRotationY(x).setPosition(tip, h - 0.22, z);
  });
  const sway = new T.Matrix4();
  let frame = -1;
  function update(time: number) {
    const next = Math.floor(time * 30);
    if (frame === next) return;
    frame = next;
    for (let i = 0; i < bases.length; i++) {
      const [x, , z] = garden.palms[i];
      sway.makeRotationZ(breeze(time, x, z) * 0.56).multiply(bases[i]);
      sway.copyPosition(bases[i]);
      tops.setMatrixAt(i, sway);
    }
    tops.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { tops, update };
}
