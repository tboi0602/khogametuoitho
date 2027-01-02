import * as T from "three";
import { pointAtProgress } from "../../../logic/course";
import type { CourseData, RiverBankHazard } from "../../../logic/types";
import { clayMaterial } from "../clay-material";
import { BIOME_ATMOSPHERE, WORLD_SCALE } from "../lighting";
import { createRiverScenery3D } from "./scenery";

export type RiverArena3D = {
  group: T.Group;
  update(time: number, checkpointIndex: number): void;
  dispose(): void;
};

function computeSmoothNormals(course: CourseData): Array<{ nx: number; ny: number }> {
  const { points } = course;
  const raw: Array<{ nx: number; ny: number }> = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.max(1e-5, Math.hypot(dx, dy));
    raw.push({ nx: -dy / len, ny: dx / len });
  }
  return raw.map((_, i) => {
    const a = raw[Math.max(0, i - 1)];
    const b = raw[i];
    const c = raw[Math.min(raw.length - 1, i + 1)];
    const sx = a.nx + b.nx * 2 + c.nx;
    const sy = a.ny + b.ny * 2 + c.ny;
    const len = Math.max(1e-5, Math.hypot(sx, sy));
    return { nx: sx / len, ny: sy / len };
  });
}

function buildRibbonStrip(
  course: CourseData,
  normals: ReadonlyArray<{ nx: number; ny: number }>,
  innerFn: (hw: number) => number,
  outerFn: (hw: number) => number,
  yInner: number,
  yOuter: number,
  side: 1 | -1,
): T.BufferGeometry {
  const { points, cumLengths } = course;
  const count = points.length;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < count; i++) {
    const nx = normals[i].nx * side;
    const ny = normals[i].ny * side;
    const p = points[i];
    const hw = p.halfWidth * WORLD_SCALE;
    const dIn = innerFn(hw);
    const dOut = outerFn(hw);
    const cx = p.x * WORLD_SCALE;
    const cz = p.y * WORLD_SCALE;
    const vCoord = cumLengths[i] * WORLD_SCALE * 0.08;

    const i0 = i * 2;
    positions[i0 * 3] = cx + nx * dIn;
    positions[i0 * 3 + 1] = yInner;
    positions[i0 * 3 + 2] = cz + ny * dIn;
    uvs[i0 * 2] = 0;
    uvs[i0 * 2 + 1] = vCoord;

    const i1 = i0 + 1;
    positions[i1 * 3] = cx + nx * dOut;
    positions[i1 * 3 + 1] = yOuter;
    positions[i1 * 3 + 2] = cz + ny * dOut;
    uvs[i1 * 2] = 1;
    uvs[i1 * 2 + 1] = vCoord;

    if (i < count - 1) {
      const a = i0;
      const b = i1;
      const c = i0 + 2;
      const d = i0 + 3;
      if (side === 1) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWaterGeometry(
  course: CourseData,
  normals: ReadonlyArray<{ nx: number; ny: number }>,
): T.BufferGeometry {
  const { points, cumLengths } = course;
  const count = points.length;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < count; i++) {
    const { nx, ny } = normals[i];
    const p = points[i];
    const hw = p.halfWidth * WORLD_SCALE + 0.9;
    const cx = p.x * WORLD_SCALE;
    const cz = p.y * WORLD_SCALE;
    const vCoord = cumLengths[i] * WORLD_SCALE * 0.085;

    const i0 = i * 2;
    positions[i0 * 3] = cx + nx * hw;
    positions[i0 * 3 + 1] = 0;
    positions[i0 * 3 + 2] = cz + ny * hw;
    uvs[i0 * 2] = 0;
    uvs[i0 * 2 + 1] = vCoord;

    const i1 = i0 + 1;
    positions[i1 * 3] = cx - nx * hw;
    positions[i1 * 3 + 1] = 0;
    positions[i1 * 3 + 2] = cz - ny * hw;
    uvs[i1 * 2] = 1;
    uvs[i1 * 2 + 1] = vCoord;

    if (i < count - 1) {
      const a = i0;
      const b = i1;
      const c = i0 + 2;
      const d = i0 + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createRiverArena3D(course: CourseData): RiverArena3D {
  const atmo = BIOME_ATMOSPHERE[course.theme];
  const normals = computeSmoothNormals(course);
  const group = new T.Group();
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  // 0. Dynamic vast valley floor auto-sized to cover 34,000px+ rivers + wide horizon buffer
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of course.points) {
    const x = p.x * WORLD_SCALE;
    const z = p.y * WORLD_SCALE;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const floorW = (maxX - minX) + 860;
  const floorD = (maxZ - minZ) + 860;
  const floorGeo = new T.PlaneGeometry(floorW, floorD);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new T.MeshStandardMaterial({ color: atmo.landTop, roughness: 0.92 });
  geos.push(floorGeo);
  mats.push(floorMat);
  const floorMesh = new T.Mesh(floorGeo, floorMat);
  floorMesh.position.set((minX + maxX) * 0.5, -0.45, (minZ + maxZ) * 0.5);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 1. Animated sunlit stylized 3D turquoise river water shader with caustics & shoreline foam
  const waterGeo = buildWaterGeometry(course, normals);
  const waterMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      shallow: { value: new T.Color(atmo.waterShallow) },
      deep: { value: new T.Color(atmo.waterDeep) },
    },
    vertexShader: `
      uniform float time;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w = sin(uv.y * 5.2 - time * 3.6 + uv.x * 6.5) * 0.055 + cos(uv.y * 9.5 - time * 5.2) * 0.025;
        pos.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 shallow;
      uniform vec3 deep;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        vec3 col = mix(shallow, deep, smoothstep(0.05, 0.36, edgeDist));
        float c1 = sin(vUv.y * 10.0 - time * 4.4 + sin(vUv.x * 13.0 + time * 1.2) * 1.4);
        float c2 = cos(vUv.y * 16.0 - time * 6.0 - vUv.x * 18.0);
        float caustics = smoothstep(0.68, 0.96, (c1 * 0.5 + 0.5) * (c2 * 0.5 + 0.5));
        float streak = smoothstep(0.84, 0.97, sin(vUv.y * 13.0 - time * 5.8 + sin(vUv.x * 14.0)) * 0.5 + 0.5);
        float bankFoam = (1.0 - smoothstep(0.018, 0.11, edgeDist)) * (0.68 + 0.32 * sin(vUv.y * 16.0 - time * 4.0));
        float foam = max(max(streak * 0.28, caustics * 0.36), bankFoam * 0.78);
        col = mix(col, vec3(0.95, 0.99, 1.0), clamp(foam, 0.0, 0.85));
        col += vec3(0.05, 0.10, 0.12) * vWave * 3.0;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  geos.push(waterGeo);
  mats.push(waterMat);
  const waterMesh = new T.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.02;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 2. Sculpted 3D riverbanks
  const sandMat = clayMaterial({ color: atmo.bankSand, roughness: 0.88, side: T.DoubleSide }, 0.06);
  const landMat = clayMaterial({ color: atmo.landTop, roughness: 0.86, side: T.DoubleSide }, 0.06);
  const cliffMat = clayMaterial({ color: atmo.cliffSide, roughness: 0.92, side: T.DoubleSide }, 0.05);
  mats.push(sandMat, landMat, cliffMat);

  for (const side of [-1, 1] as const) {
    const shoreGeo = buildRibbonStrip(course, normals, (hw) => hw - 0.15, (hw) => hw + 1.65, -0.35, 1.05, side);
    const shore = new T.Mesh(shoreGeo, sandMat);
    shore.receiveShadow = true;
    shore.castShadow = true;

    const terraceGeo = buildRibbonStrip(course, normals, (hw) => hw + 1.6, (hw) => hw + 7.4, 1.05, 1.6, side);
    const terrace = new T.Mesh(terraceGeo, landMat);
    terrace.receiveShadow = true;

    const outerSlopeGeo = buildRibbonStrip(course, normals, (hw) => hw + 7.35, (hw) => hw + 11.8, 1.6, -0.45, side);
    const outerSlope = new T.Mesh(outerSlopeGeo, cliffMat);

    geos.push(shoreGeo, terraceGeo, outerSlopeGeo);
    group.add(shore, terrace, outerSlope);
  }

  // 3. 3D Hazard Banks (red metal spikes & glowing molten lava strips)
  const spikeMat = clayMaterial({ color: "#e11d48", roughness: 0.36, metalness: 0.2 }, 0.2);
  const spikeCollarMat = clayMaterial({ color: "#3b4657", roughness: 0.48, metalness: 0.35 }, 0.1);
  const lavaMat = new T.MeshStandardMaterial({
    color: "#ff5a14",
    emissive: "#ff4800",
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });
  mats.push(spikeMat, spikeCollarMat, lavaMat);

  const spikePositions: Array<{ x: number; z: number; rotY: number }> = [];
  const lavaPositions: Array<{ x: number; z: number; rotY: number; len: number }> = [];

  const { points } = course;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1) continue;
    const nx = -dy / segLen;
    const ny = dx / segLen;

    const addBank = (hazard: RiverBankHazard, side: 1 | -1) => {
      if (hazard === "normal") return;
      const hw = ((a.halfWidth + b.halfWidth) * 0.5) * WORLD_SCALE;
      const mx = ((a.x + b.x) * 0.5) * WORLD_SCALE + nx * side * hw;
      const mz = ((a.y + b.y) * 0.5) * WORLD_SCALE + ny * side * hw;
      const inwardAngle = Math.atan2(-ny * side, -nx * side);

      if (hazard === "spikes") {
        spikePositions.push({ x: mx, z: mz, rotY: -inwardAngle });
      } else if (hazard === "lava") {
        lavaPositions.push({ x: mx, z: mz, rotY: -Math.atan2(dy, dx), len: segLen * WORLD_SCALE + 0.45 });
      }
    };

    addBank(a.leftHazard, 1);
    addBank(a.rightHazard, -1);
  }

  if (spikePositions.length > 0) {
    const spikeGeo = new T.ConeGeometry(0.42, 1.38, 7);
    spikeGeo.rotateZ(-Math.PI / 2);
    const collarGeo = new T.CylinderGeometry(0.54, 0.58, 0.28, 8);
    collarGeo.rotateZ(-Math.PI / 2);
    geos.push(spikeGeo, collarGeo);
    const spikeInst = new T.InstancedMesh(spikeGeo, spikeMat, spikePositions.length);
    const collarInst = new T.InstancedMesh(collarGeo, spikeCollarMat, spikePositions.length);
    spikeInst.castShadow = true;
    const dummy = new T.Object3D();
    spikePositions.forEach((s, idx) => {
      dummy.position.set(s.x, 0.72, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      spikeInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(s.x - Math.cos(-s.rotY) * 0.56, 0.72, s.z - Math.sin(-s.rotY) * 0.56);
      dummy.updateMatrix();
      collarInst.setMatrixAt(idx, dummy.matrix);
    });
    spikeInst.instanceMatrix.needsUpdate = true;
    collarInst.instanceMatrix.needsUpdate = true;
    group.add(spikeInst, collarInst);
  }

  if (lavaPositions.length > 0) {
    const lavaGeo = new T.BoxGeometry(1, 0.9, 1.05);
    geos.push(lavaGeo);
    const lavaInst = new T.InstancedMesh(lavaGeo, lavaMat, lavaPositions.length);
    const dummy = new T.Object3D();
    lavaPositions.forEach((l, idx) => {
      dummy.position.set(l.x, 0.45, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.set(l.len, 1, 1);
      dummy.updateMatrix();
      lavaInst.setMatrixAt(idx, dummy.matrix);
    });
    lavaInst.instanceMatrix.needsUpdate = true;
    group.add(lavaInst);
  }

  // 4. Multi-Layer Stylized Valley Hills, Forests, Tiki Huts & Lily Pads!
  const scenery = createRiverScenery3D(course, normals);
  group.add(scenery.group);

  // 5. Festive 3D Checkpoint Archways with Bunting Pennant Flags & Glowing Lanterns!
  const poleGeo = new T.CylinderGeometry(0.18, 0.24, 5.4, 10);
  const flagGeo = new T.BoxGeometry(0.14, 1.35, 2.2);
  const buoyGeo = new T.SphereGeometry(0.46, 12, 10);
  const pennantGeo = new T.ConeGeometry(0.36, 0.85, 3);
  pennantGeo.rotateX(Math.PI);
  const poleMat = clayMaterial({ color: "#8c5c38", roughness: 0.78 }, 0.1);
  const ropeMat = clayMaterial({ color: "#f5e4bd", roughness: 0.85 }, 0.1);
  const unreachedMat = clayMaterial({ color: "#f97316", roughness: 0.45 }, 0.22, true);
  const reachedMat = clayMaterial({ color: "#22c55e", emissive: "#16a34a", emissiveIntensity: 0.45, roughness: 0.35 }, 0.22);
  const lanternMat = new T.MeshStandardMaterial({ color: "#fff3b0", emissive: "#ffaa00", emissiveIntensity: 0.85, roughness: 0.25 });
  const buntColors = [
    clayMaterial({ color: "#ff5d8f", roughness: 0.5 }, 0.18, true),
    clayMaterial({ color: "#ffd166", roughness: 0.5 }, 0.18, true),
    clayMaterial({ color: "#38bdf8", roughness: 0.5 }, 0.18, true),
    clayMaterial({ color: "#4ade80", roughness: 0.5 }, 0.18, true),
  ];
  geos.push(poleGeo, flagGeo, buoyGeo, pennantGeo);
  mats.push(poleMat, ropeMat, unreachedMat, reachedMat, lanternMat, ...buntColors);

  const cpFlagPairs: Array<{ index: number; flags: T.Mesh[]; buoys: T.Mesh[] }> = [];
  for (const cp of course.checkpoints) {
    if (cp.index === 0) continue;
    const cpGroup = new T.Group();
    cpGroup.position.set(cp.x * WORLD_SCALE, 0, cp.y * WORLD_SCALE);
    cpGroup.rotation.y = -cp.heading;
    const hw = cp.halfWidth * WORLD_SCALE;
    const flags: T.Mesh[] = [];
    const buoys: T.Mesh[] = [];

    for (const side of [-1, 1]) {
      const pole = new T.Mesh(poleGeo, poleMat);
      pole.position.set(0, 2.7, side * (hw + 0.85));
      pole.castShadow = true;

      const lantern = new T.Mesh(buoyGeo, lanternMat);
      lantern.position.set(0, 5.45, side * (hw + 0.85));
      lantern.scale.set(0.75, 0.9, 0.75);

      const flag = new T.Mesh(flagGeo, unreachedMat);
      flag.position.set(0, 4.35, side * (hw - 0.3));
      flag.castShadow = true;
      flags.push(flag);

      const buoy = new T.Mesh(buoyGeo, unreachedMat);
      buoy.position.set(0, 0.25, side * (hw - 0.75));
      buoys.push(buoy);

      cpGroup.add(pole, lantern, flag, buoy);
    }

    // Overhead drooping bunting rope + colorful carnival triangular pennants
    const span = (hw + 0.85) * 2;
    const cableGeo = new T.CylinderGeometry(0.045, 0.045, span, 6);
    cableGeo.rotateX(Math.PI / 2);
    geos.push(cableGeo);
    const cable = new T.Mesh(cableGeo, ropeMat);
    cable.position.set(0, 5.05, 0);
    cpGroup.add(cable);

    const pCount = Math.max(6, Math.floor(span / 1.45));
    for (let k = 0; k < pCount; k++) {
      const t = (k + 0.5) / pCount;
      const zPos = -span * 0.5 + t * span;
      const sag = Math.sin(t * Math.PI) * 0.35;
      const pen = new T.Mesh(pennantGeo, buntColors[k % buntColors.length]);
      pen.position.set(0, 4.68 - sag, zPos);
      cpGroup.add(pen);
    }

    group.add(cpGroup);
    cpFlagPairs.push({ index: cp.index, flags, buoys });
  }

  // 6. Grand 3D Checkered Finish Archway at progress 0.968
  const fin = pointAtProgress(course.points, course.cumLengths, course.totalLength, 0.968, 0);
  const finGroup = new T.Group();
  finGroup.position.set(fin.x * WORLD_SCALE, 0, fin.y * WORLD_SCALE);
  finGroup.rotation.y = -fin.heading;
  const finHw = fin.halfWidth * WORLD_SCALE;

  const pillarGeo = new T.CylinderGeometry(0.48, 0.62, 8.2, 12);
  const finialGeo = new T.OctahedronGeometry(0.85, 1);
  const whiteCheckMat = clayMaterial({ color: "#ffffff", roughness: 0.42 }, 0.14);
  const darkCheckMat = clayMaterial({ color: "#1d1b2a", roughness: 0.52 }, 0.1);
  const goldMat = clayMaterial({ color: "#ffd047", roughness: 0.32, metalness: 0.25 }, 0.24, true);
  geos.push(pillarGeo, finialGeo);
  mats.push(whiteCheckMat, darkCheckMat, goldMat);

  for (const side of [-1, 1]) {
    const pillar = new T.Mesh(pillarGeo, goldMat);
    pillar.position.set(0, 4.1, side * (finHw + 0.65));
    pillar.castShadow = true;

    const finial = new T.Mesh(finialGeo, lanternMat);
    finial.position.set(0, 8.6, side * (finHw + 0.65));
    finGroup.add(pillar, finial);
  }
  const tileSize = 1.25;
  const span = finHw * 2 + 1.3;
  const cols = Math.max(4, Math.ceil(span / tileSize));
  const tileGeo = new T.BoxGeometry(0.42, tileSize, span / cols);
  geos.push(tileGeo);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 2; r++) {
      const tile = new T.Mesh(tileGeo, (c + r) % 2 === 0 ? whiteCheckMat : darkCheckMat);
      tile.position.set(0, 6.2 + r * tileSize, -span / 2 + (c + 0.5) * (span / cols));
      finGroup.add(tile);
    }
  }
  group.add(finGroup);

  return {
    group,
    update(time, checkpointIndex) {
      waterMat.uniforms.time.value = time;
      lavaMat.emissiveIntensity = 0.78 + Math.sin(time * 5.2) * 0.28;
      for (const pair of cpFlagPairs) {
        const mat = pair.index <= checkpointIndex ? reachedMat : unreachedMat;
        for (const f of pair.flags) {
          f.material = mat;
          f.rotation.y = Math.sin(time * 5.5 + pair.index) * 0.24;
        }
        for (const b of pair.buoys) {
          b.material = mat;
          b.position.y = 0.22 + Math.sin(time * 4 + pair.index) * 0.08;
        }
      }
    },
    dispose() {
      scenery.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
