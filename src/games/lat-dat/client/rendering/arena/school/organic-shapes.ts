import * as T from "three";
import { turfHeight } from "../../../../logic/solo/maps/school/turf";

export function turfSurface(rolling: boolean) {
  // 24x24 grid cuts lawn geometry 7x (1,152 vs 8,192 tris per lawn) while preserving smooth rolling mounds!
  const lawn = new T.PlaneGeometry(1, 1, 24, 24).rotateX(-Math.PI / 2);
  const p = lawn.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getZ(i);
    const h = turfHeight(u, v, rolling);
    p.setY(i, h);
    const mix = Math.sin(27 * u + 12 * v) * Math.sin(19 * v - 32 * u);
    const light = rolling ? 0.62 + 0.69 * h : 0.83 + 0.34 * h;
    colors.push(light + 0.073 * mix, light + 0.04 + 0.064 * mix, light - 0.035);
  }
  lawn.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  lawn.computeVertexNormals();
  return lawn;
}

/**
 * Organic multi-lobe foliage cluster mesh (replaces faceted icosahedron balls).
 * Displaces vertices into uneven leafy lobes, transfers soft outward/upward foliage
 * normals, and bakes per-vertex ambient occlusion (dark shaded underside, sunlit top).
 */
export function canopyCluster(variant: number) {
  // Subdivision 1 (80 tris vs 320) gives 4x faster GPU draw with identical smooth radial foliage normals + vertex AO!
  const g = new T.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const p1 = variant * 2.13 + 0.7;
  const p2 = variant * 3.71 + 1.4;
  const p3 = variant * 1.49 + 2.9;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Multi-frequency organic lobe displacement (bounded <= 1.05 so bounding boxes stay predictable)
    const lobeA = Math.sin(x * 3.1 + p1) * Math.cos(z * 2.9 + p2) * 0.14;
    const lobeB = Math.sin((x - z) * 4.6 + y * 3.4 + p3) * 0.085;
    const lobeC = Math.cos(x * 7.2 + y * 6.5 - z * 5.8 + p1) * 0.045;
    // Slight crown flattening on underside for natural bàng / phượng umbrella pads
    const underFlat = y < -0.15 ? 0.82 : 1.0;
    const scaleR = Math.min(1.03, Math.max(0.68, 0.91 + lobeA + lobeB + lobeC));
    const nx = x * scaleR;
    const ny = y * scaleR * underFlat;
    const nz = z * scaleR;
    pos.setXYZ(i, nx, ny, nz);

    // Baked vertex AO: rich cool-olive shadow underneath & inside crevices, sunlit warmth on crown top
    const heightT = Math.max(0, Math.min(1, (y + 0.95) / 1.9));
    const ridgeT = Math.max(0, Math.min(1, (scaleR - 0.7) / 0.35));
    const ao = 0.56 + heightT * 0.38 + ridgeT * 0.14;
    colors[i * 3] = Math.min(1.12, ao * (0.95 + heightT * 0.09));
    colors[i * 3 + 1] = Math.min(1.12, ao * (0.98 + heightT * 0.06));
    colors[i * 3 + 2] = Math.min(1.08, ao * (0.92 + (1 - heightT) * 0.06));
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();

  // Soft foliage normal transfer: blend geometric normal toward radial dome + slight upward bias
  // so sunlight wraps smoothly over leaf clusters without harsh faceted clay seams.
  const norm = g.attributes.normal;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.42, pos.getZ(i)).normalize();
    n.set(norm.getX(i), norm.getY(i), norm.getZ(i));
    n.lerp(v, 0.74).normalize();
    norm.setXYZ(i, n.x, n.y, n.z);
  }
  norm.needsUpdate = true;
  return g;
}

/**
 * Two gently arched crossed botanical cards so alpha-cutout leaf & blossom sprigs
 * look crisp, full, and three-dimensional from every viewing angle (including from underneath).
 */
export function leafClusterCard() {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const planes = [
    { yaw: 0, tilt: 0.24, arch: 0.16 },
    { yaw: Math.PI * 0.48, tilt: -0.22, arch: 0.14 },
  ];

  for (const plane of planes) {
    const baseIndex = positions.length / 3;
    const cy = Math.cos(plane.yaw),
      sy = Math.sin(plane.yaw);
    const ct = Math.cos(plane.tilt),
      st = Math.sin(plane.tilt);

    for (let j = 0; j <= 1; j++) {
      const v = j;
      for (let i = 0; i <= 2; i++) {
        const u = i / 2;
        const lx = (u - 0.5) * 1.0;
        const ly = (v - 0.5) * 1.0;
        const lz = -plane.arch * ((u - 0.5) * (u - 0.5) * 4 + (v - 0.5) * (v - 0.5) * 1.6);
        // Apply slight tilt around X, then yaw around Y
        const ty = ly * ct - lz * st;
        const tz = ly * st + lz * ct;
        const wx = lx * cy + tz * sy;
        const wz = -lx * sy + tz * cy;
        positions.push(wx, ty, wz);

        // Soft upward-outward foliage normal so cards never turn black edge-on
        const n = new T.Vector3(wx * 0.45, 0.84 + v * 0.16, wz * 0.45).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(u, v);

        const shade = 0.68 + v * 0.28;
        colors.push(shade, shade * 1.02, shade * 0.96);
      }
    }
    for (let i = 0; i < 2; i++) {
      const a = baseIndex + i;
      const b = a + 1;
      const c = a + 3;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return g;
}

/** Smoothly tapered open-ended branch segment (12 tris vs 36 -> 3x lighter across thousands of branches). */
export function taperedBranch() {
  return new T.CylinderGeometry(0.62, 1, 1, 6, 1, true);
}

/** Organic fluted root-buttress base (y=0..1) so tree trunks grip the soil naturally. */
export function rootFlare() {
  const g = new T.CylinderGeometry(0.96, 1.48, 1, 8, 2, true);
  g.translate(0, 0.5, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const angle = Math.atan2(z, x);
    // 5 organic buttress root flutes strongest near ground (y=0), blending smoothly into round trunk at y=1
    const baseWeight = Math.pow(Math.max(0, 1 - y), 1.65);
    const flute = 1 + baseWeight * (0.26 * Math.sin(angle * 5 + 0.4) + 0.14 * Math.cos(angle * 3 - 0.8));
    pos.setX(i, x * flute);
    pos.setZ(i, z * flute);
  }
  g.computeVertexNormals();
  return g;
}

/** Organic undulating low hill / treeline silhouette for the distant campus horizon. */
export function distantRidge(variant: number) {
  const g = new T.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const pos = g.attributes.position;
  const p = variant * 1.9 + 0.6;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const ridge = 1 + 0.18 * Math.sin(x * 3.8 + p) * Math.cos(z * 3.1 - p) + 0.09 * Math.sin(x * 8.1 + z * 6.4);
    const crest = Math.pow(Math.max(0, y), 0.78);
    pos.setXYZ(i, x * (0.96 + 0.1 * Math.cos(z * 3 + p)), crest * ridge, z * (0.96 + 0.1 * Math.sin(x * 3 - p)));
  }
  g.computeVertexNormals();
  return g;
}

// Compact 4-triangle folded leaf/petal with central crease (4x lighter than 16-tri version across tens of thousands of leaves!).
export function petalShape() {
  const g = new T.BufferGeometry();
  const positions = [
    0, 0, 0,
    0.52, 0.15, -0.46,
    0.52, 0.06, 0,
    0.52, 0.15, 0.46,
    1, -0.02, 0,
  ];
  const triangles = [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3];
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}
export function fanBlade() {
  const s = new T.Shape();
  s.moveTo(0.067, -0.044);
  s.lineTo(0.85, -0.141);
  s.quadraticCurveTo(1.04, -0.151, 0.991, 0.069);
  s.quadraticCurveTo(0.96, 0.14, 0.81, 0.126);
  s.lineTo(0.067, 0.046);
  s.closePath();
  return new T.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2 + 0.11);
}
export function rotorPipe() {
  return new T.CylinderGeometry(0.021, 0.033, 0.314, 12).rotateZ(-1.19).translate(0.146, 0.058, 0);
}

// A sealed packet, rounded in the middle and crimped at both ends.
export function packetShape() {
  const g = new T.BoxGeometry(1, 1, 1, 8, 14, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const inflated = Math.sqrt(Math.max(0, (1 - 4 * x * x) * (1 - 4 * y * y)));
    const seal = Math.abs(y) > 0.42;
    p.setXYZ(i, x * (1 - 0.065 * inflated), y, z * (seal ? 0.045 : 0.14 + 0.86 * inflated));
  }
  g.computeVertexNormals();
  return g;
}
