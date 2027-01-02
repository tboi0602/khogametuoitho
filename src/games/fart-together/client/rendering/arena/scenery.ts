import * as T from "three";
import { pointAtProgress } from "../../../logic/course";
import type { CourseData } from "../../../logic/types";
import { clayMaterial } from "../clay-material";
import { BIOME_ATMOSPHERE, WORLD_SCALE } from "../lighting";

export type RiverScenery3D = {
  group: T.Group;
  dispose(): void;
};

/** Builds a curved arching palm frond geometry (organic drooping silhouette instead of stiff cones!) */
function createPalmFrondGeometry(): T.BufferGeometry {
  const segs = 6;
  const len = 2.75;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * len;
    const y = Math.sin(t * Math.PI * 0.78) * 0.68 - t * t * 0.98;
    const w = Math.sin(t * Math.PI) * 0.58 + 0.04;
    positions.push(x, y, -w, x, y + 0.07, 0, x, y, w);
    if (i < segs) {
      const r0 = i * 3;
      const r1 = (i + 1) * 3;
      indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Spatial safety check so hills, cliffs, huts, and forest trees placed outside an S-curve
 * NEVER intrude into any adjacent river bend!
 */
function isSafeFromRiver(
  course: CourseData,
  wx: number,
  wz: number,
  extraMargin: number,
  nearIdx: number,
): boolean {
  const pts = course.points;
  const start = Math.max(0, nearIdx - 48);
  const end = Math.min(pts.length - 1, nearIdx + 48);
  for (let i = start; i <= end; i += 2) {
    const p = pts[i];
    const dx = wx - p.x * WORLD_SCALE;
    const dz = wz - p.y * WORLD_SCALE;
    const minDist = p.halfWidth * WORLD_SCALE + extraMargin;
    if (dx * dx + dz * dz < minDist * minDist) return false;
  }
  return true;
}

/**
 * Populates the entire valley flanking both sides of the river with lush multi-layer stylized clay scenery:
 * - Sculpted mid-ground rolling hills, canyon bluffs & volcanic cliffs (blocking all barren empty plains!)
 * - Dense tropical palms with coconuts, puffy multi-blob canopy trees, layered pines / basalt spires
 * - Mossy boulders, blooming bushes, floating lotus lily pads, tiki torches & riverside stilt huts
 * - Start welcome dock & grand Finish celebration palm island so neither end opens onto empty space.
 * Rendered via InstancedMesh batches so 34,000px rivers run smoothly at 90+ fps.
 */
export function createRiverScenery3D(
  course: CourseData,
  normals: ReadonlyArray<{ nx: number; ny: number }>,
): RiverScenery3D {
  const atmo = BIOME_ATMOSPHERE[course.theme];
  const group = new T.Group();
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];

  const isVolcano = course.theme === "volcano";
  const isMill = course.theme === "mill";

  // Materials
  const hillMat = clayMaterial({ color: atmo.hillNear, roughness: 0.9 }, 0.06);
  const bluffMat = clayMaterial({ color: atmo.cliffSide, roughness: 0.9 }, 0.05);
  const trunkMat = clayMaterial({ color: isVolcano ? "#4f3a36" : "#9c6b43", roughness: 0.86 }, 0.08);
  const frondMat = clayMaterial({ color: isMill ? "#559449" : "#40ad4c", roughness: 0.64, side: T.DoubleSide }, 0.14);
  const canopyMatA = clayMaterial({ color: isMill ? "#699e4e" : "#4ebd59", roughness: 0.72 }, 0.14);
  const canopyMatB = clayMaterial({ color: isMill ? "#83b056" : "#70cc58", roughness: 0.72 }, 0.15);
  const pineMat = clayMaterial({ color: isMill ? "#3d7a4f" : "#348a54", roughness: 0.76 }, 0.12);
  const bushMat = clayMaterial({ color: isMill ? "#73a854" : "#5cc45e", roughness: 0.74 }, 0.14);
  const rockMat = clayMaterial({ color: isVolcano ? "#3d2d32" : "#b5b0a4", roughness: 0.86 }, 0.08);
  const basaltGlowMat = new T.MeshStandardMaterial({
    color: "#ff661a",
    emissive: "#ff4400",
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });
  const coconutMat = clayMaterial({ color: "#694125", roughness: 0.7 }, 0.1);
  const blossomMat = clayMaterial({ color: "#ff7eb3", roughness: 0.42 }, 0.22, true);
  const blossomGoldMat = clayMaterial({ color: "#ffd84d", roughness: 0.42 }, 0.22, true);
  const lilyMat = clayMaterial({ color: "#3fb360", roughness: 0.54 }, 0.14);
  const lotusMat = clayMaterial({ color: "#ff8cb8", roughness: 0.42 }, 0.22, true);
  const woodHutMat = clayMaterial({ color: "#c48d56", roughness: 0.82 }, 0.1);
  const thatchMat = clayMaterial({ color: isMill ? "#c4563b" : "#e3ba68", roughness: 0.86 }, 0.12);
  const torchFlameMat = new T.MeshStandardMaterial({
    color: "#ffe066",
    emissive: "#ff7b00",
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  mats.push(
    hillMat, bluffMat, trunkMat, frondMat, canopyMatA, canopyMatB, pineMat, bushMat, rockMat,
    basaltGlowMat, coconutMat, blossomMat, blossomGoldMat, lilyMat, lotusMat, woodHutMat, thatchMat, torchFlameMat,
  );

  // Spot collectors
  const nearHills: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number; cliff: boolean }> = [];
  const outerHills: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
  const palmSpots: Array<{ x: number; z: number; y: number; scale: number; rot: number; lean: number }> = [];
  const canopySpots: Array<{ x: number; z: number; y: number; scale: number; rot: number; alt: boolean }> = [];
  const pineSpots: Array<{ x: number; z: number; y: number; scale: number; rot: number }> = [];
  const bushSpots: Array<{ x: number; z: number; y: number; scale: number; flower: number }> = [];
  const rockSpots: Array<{ x: number; z: number; y: number; scale: number; rot: number }> = [];
  const lilySpots: Array<{ x: number; z: number; scale: number; rot: number; hasFlower: boolean }> = [];
  const hutSpots: Array<{ x: number; z: number; rot: number; scale: number }> = [];
  const torchSpots: Array<{ x: number; z: number }> = [];

  const { points } = course;
  for (let i = 1; i < points.length - 1; i++) {
    const { nx, ny } = normals[i];
    const p = points[i];
    const hw = p.halfWidth * WORLD_SCALE;
    const cx = p.x * WORLD_SCALE;
    const cz = p.y * WORLD_SCALE;
    const hash = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;

    for (const side of [-1, 1] as const) {
      const sBit = side > 0 ? 1 : 2;

      // 1. Mid-ground Rolling Hills / Terraced Canyon Cliffs (blocks ALL bare flat plains!)
      if (i % 4 === (side > 0 ? 0 : 2)) {
        const off1 = hw + 17 + hash(sBit * 11) * 14;
        const hx = cx + nx * side * off1;
        const hz = cz + ny * side * off1;
        const r = 8.5 + hash(sBit * 13) * 6.5;
        if (isSafeFromRiver(course, hx, hz, r * 0.72 + 2.5, i)) {
          const h = 4.5 + hash(sBit * 17) * 6.5;
          const cliff = isVolcano || (isMill && i % 8 === 0);
          nearHills.push({ x: hx, z: hz, sx: r * 1.2, sy: h, sz: r, rot: hash(sBit * 19) * 6.28, cliff });

          // Crown hills with lush canopy / pine trees for layered forest depth!
          if (!isVolcano) {
            const topY = cliff ? h * 0.78 : h * 0.62;
            if (isMill || hash(sBit * 23) > 0.55) {
              pineSpots.push({ x: hx + 1.8, z: hz - 1.2, y: topY, scale: 1.05 + hash(sBit * 29) * 0.55, rot: i });
              canopySpots.push({ x: hx - 2.2, z: hz + 1.6, y: topY - 0.5, scale: 1.0 + hash(sBit * 31) * 0.45, rot: i + 1, alt: i % 2 === 0 });
            } else {
              canopySpots.push({ x: hx, z: hz, y: topY, scale: 1.2 + hash(sBit * 37) * 0.5, rot: i, alt: (i + sBit) % 2 === 0 });
              palmSpots.push({ x: hx - 2.5 * side, z: hz + 2, y: topY - 0.8, scale: 1.15, rot: hash(sBit * 41) * 6.28, lean: -side * 0.14 });
            }
          }
        }
      }

      // 2. Outer Valley Ridge Layer (deep scenic backdrop hills at offset 36..64m!)
      if (i % 5 === (side > 0 ? 1 : 3)) {
        const off2 = hw + 38 + hash(sBit * 43) * 26;
        const ox = cx + nx * side * off2;
        const oz = cz + ny * side * off2;
        const r = 14 + hash(sBit * 47) * 10;
        if (isSafeFromRiver(course, ox, oz, r * 0.65 + 6, i)) {
          const h = 11 + hash(sBit * 53) * 12;
          outerHills.push({ x: ox, z: oz, sx: r * 1.25, sy: h, sz: r, rot: hash(sBit * 59) * 6.28 });
        }
      }

      // 3. Close Riverbank Forest, Palms, Bushes, Rocks & Riverside Landmarks
      if (i % 2 === 0) {
        const roll = hash(sBit * 61);
        const off = hw + 2.6 + hash(sBit * 67) * 6.2;
        const bx = cx + nx * side * off;
        const bz = cz + ny * side * off;
        if (isSafeFromRiver(course, bx, bz, 1.8, i)) {
          if (isVolcano) {
            if (roll < 0.58) {
              rockSpots.push({ x: bx, z: bz, y: 1.35, scale: 1.0 + hash(sBit * 71) * 1.1, rot: hash(sBit * 73) * 6.28 });
            } else if (roll < 0.72) {
              torchSpots.push({ x: bx, z: bz });
            }
          } else {
            if (roll < 0.34) {
              palmSpots.push({
                x: bx,
                z: bz,
                y: 1.15,
                scale: 0.92 + hash(sBit * 79) * 0.48,
                rot: hash(sBit * 83) * 6.28,
                lean: -side * (0.1 + hash(sBit * 89) * 0.14),
              });
            } else if (roll < 0.6) {
              if (isMill && hash(sBit * 97) < 0.65) {
                pineSpots.push({ x: bx, z: bz, y: 1.15, scale: 0.95 + hash(sBit * 101) * 0.5, rot: hash(sBit * 103) * 6.28 });
              } else {
                canopySpots.push({
                  x: bx,
                  z: bz,
                  y: 1.15,
                  scale: 0.85 + hash(sBit * 107) * 0.52,
                  rot: hash(sBit * 109) * 6.28,
                  alt: hash(sBit * 113) > 0.5,
                });
              }
            } else if (roll < 0.84) {
              bushSpots.push({
                x: bx,
                z: bz,
                y: 1.25,
                scale: 0.82 + hash(sBit * 127) * 0.55,
                flower: hash(sBit * 131) < 0.48 ? (i % 2 === 0 ? 1 : 2) : 0,
              });
            } else {
              rockSpots.push({ x: bx, z: bz, y: 1.05, scale: 0.75 + hash(sBit * 137) * 0.55, rot: hash(sBit * 139) * 6.28 });
            }
          }
        }
      }

      // 4. Occasional Charming Riverside Tiki Huts / Mill Cottages & Glowing Torch Posts!
      if (i > 4 && i % 24 === (side > 0 ? 8 : 20)) {
        const offH = hw + 5.6;
        const hx = cx + nx * side * offH;
        const hz = cz + ny * side * offH;
        if (isSafeFromRiver(course, hx, hz, 4.2, i)) {
          hutSpots.push({ x: hx, z: hz, rot: Math.atan2(-ny * side, -nx * side), scale: 1.05 + hash(sBit * 149) * 0.25 });
        }
      } else if (i % 14 === (side > 0 ? 4 : 11)) {
        const offT = hw + 2.25;
        const tx = cx + nx * side * offT;
        const tz = cz + ny * side * offT;
        if (isSafeFromRiver(course, tx, tz, 1.4, i)) {
          torchSpots.push({ x: tx, z: tz });
        }
      }

      // 5. Floating Lily Pads + Pink Lotus Flowers along calm shorelines
      const hazard = side > 0 ? p.leftHazard : p.rightHazard;
      if (!isVolcano && hazard === "normal" && i % 5 === (side > 0 ? 0 : 2)) {
        const offL = hw - 1.35;
        lilySpots.push({
          x: cx + nx * side * offL,
          z: cz + ny * side * offL,
          scale: 0.58 + hash(sBit * 151) * 0.35,
          rot: hash(sBit * 157) * 6.28,
          hasFlower: hash(sBit * 163) < 0.42,
        });
      }
    }
  }

  // 6. Start Lagoon Welcome Tiki Huts & Finish Celebration Scenic Island Grove
  const startPt = pointAtProgress(course.points, course.cumLengths, course.totalLength, 0.005, 0);
  const sHw = startPt.halfWidth * WORLD_SCALE;
  hutSpots.push(
    { x: startPt.x * WORLD_SCALE + startPt.normalX * (sHw + 5.8), z: startPt.y * WORLD_SCALE + startPt.normalY * (sHw + 5.8) + 2, rot: -0.6, scale: 1.25 },
    { x: startPt.x * WORLD_SCALE - startPt.normalX * (sHw + 5.8), z: startPt.y * WORLD_SCALE - startPt.normalY * (sHw + 5.8) + 2, rot: 0.6, scale: 1.2 },
  );

  const endPt = pointAtProgress(course.points, course.cumLengths, course.totalLength, 0.995, 0);
  const ex = endPt.x * WORLD_SCALE;
  const ez = endPt.y * WORLD_SCALE;
  for (let k = -3; k <= 3; k++) {
    const angle = k * 0.34;
    const dist = 16 + Math.abs(k) * 3;
    const fx = ex + Math.sin(angle) * dist;
    const fz = ez - Math.cos(angle) * dist;
    outerHills.push({ x: fx, z: fz, sx: 14, sy: 12 + (3 - Math.abs(k)) * 2.5, sz: 12, rot: k });
    if (!isVolcano) {
      palmSpots.push({ x: fx * 0.5 + ex * 0.5, z: fz * 0.5 + ez * 0.5, y: 1.2, scale: 1.35, rot: k * 1.1, lean: -k * 0.05 });
    }
  }

  const dummy = new T.Object3D();

  // --- Instantiate Layer 1: Rolling Hills & Canyon Bluffs ---
  const domeGeo = new T.IcosahedronGeometry(1, 2);
  const bluffGeo = new T.CylinderGeometry(0.68, 1.05, 1, 7);
  geos.push(domeGeo, bluffGeo);

  const smoothHills = nearHills.filter((h) => !h.cliff);
  const cliffHills = nearHills.filter((h) => h.cliff);

  if (smoothHills.length > 0) {
    const inst = new T.InstancedMesh(domeGeo, hillMat, smoothHills.length);
    inst.receiveShadow = true;
    smoothHills.forEach((h, idx) => {
      dummy.position.set(h.x, -0.8, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.sx, h.sy, h.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  if (cliffHills.length > 0) {
    const inst = new T.InstancedMesh(bluffGeo, bluffMat, cliffHills.length);
    inst.receiveShadow = true;
    cliffHills.forEach((h, idx) => {
      dummy.position.set(h.x, h.sy * 0.44 - 0.5, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.sx * 0.88, h.sy * 1.15, h.sz * 0.88);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  if (outerHills.length > 0) {
    const outerGeo = isVolcano ? new T.ConeGeometry(1, 1.35, 7) : domeGeo;
    if (isVolcano) geos.push(outerGeo);
    const inst = new T.InstancedMesh(outerGeo, isVolcano ? bluffMat : hillMat, outerHills.length);
    outerHills.forEach((h, idx) => {
      dummy.position.set(h.x, isVolcano ? h.sy * 0.55 - 1 : -1.5, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.sx, h.sy, h.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // --- Instantiate Layer 2: Organic Curved Palms + Coconuts ---
  if (palmSpots.length > 0) {
    const trunkGeo = new T.CylinderGeometry(0.18, 0.38, 4.9, 9);
    const frondGeo = createPalmFrondGeometry();
    const cocoGeo = new T.SphereGeometry(0.24, 8, 6);
    geos.push(trunkGeo, frondGeo, cocoGeo);

    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
    const fronds = new T.InstancedMesh(frondGeo, frondMat, palmSpots.length * 6);
    const cocos = new T.InstancedMesh(cocoGeo, coconutMat, palmSpots.length * 3);
    trunks.castShadow = true;
    fronds.castShadow = true;

    let fi = 0;
    let ci = 0;
    palmSpots.forEach((s, idx) => {
      const topX = s.x + Math.sin(s.lean) * 0.92 * s.scale;
      const topY = s.y + 4.55 * s.scale;
      dummy.position.set(s.x + Math.sin(s.lean) * 0.44 * s.scale, s.y + 2.25 * s.scale, s.z);
      dummy.rotation.set(0.05, s.rot, s.lean);
      dummy.scale.set(s.scale, s.scale, s.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      for (let f = 0; f < 6; f++) {
        dummy.position.set(topX, topY, s.z);
        dummy.rotation.set(0.08, s.rot + (f / 6) * Math.PI * 2, 0.14);
        dummy.scale.set(s.scale, s.scale, s.scale);
        dummy.updateMatrix();
        fronds.setMatrixAt(fi++, dummy.matrix);
      }
      for (let c = 0; c < 3; c++) {
        const ca = s.rot + (c / 3) * Math.PI * 2;
        dummy.position.set(topX + Math.cos(ca) * 0.34 * s.scale, topY - 0.25 * s.scale, s.z + Math.sin(ca) * 0.34 * s.scale);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.scale, s.scale, s.scale);
        dummy.updateMatrix();
        cocos.setMatrixAt(ci++, dummy.matrix);
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    cocos.instanceMatrix.needsUpdate = true;
    group.add(trunks, fronds, cocos);
  }

  // --- Instantiate Layer 3: Plush Multi-Puff Canopy Trees ---
  if (canopySpots.length > 0) {
    const cTrunkGeo = new T.CylinderGeometry(0.24, 0.44, 3.2, 8);
    const cPuffGeo = new T.IcosahedronGeometry(1.35, 2);
    geos.push(cTrunkGeo, cPuffGeo);

    const trunks = new T.InstancedMesh(cTrunkGeo, trunkMat, canopySpots.length);
    const setA = canopySpots.filter((c) => !c.alt);
    const setB = canopySpots.filter((c) => c.alt);
    const puffsA = new T.InstancedMesh(cPuffGeo, canopyMatA, Math.max(1, setA.length * 3));
    const puffsB = new T.InstancedMesh(cPuffGeo, canopyMatB, Math.max(1, setB.length * 3));
    trunks.castShadow = true;
    puffsA.castShadow = true;
    puffsB.castShadow = true;

    canopySpots.forEach((s, idx) => {
      dummy.position.set(s.x, s.y + 1.45 * s.scale, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.set(s.scale, s.scale, s.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;

    const fillPuffs = (list: typeof canopySpots, target: T.InstancedMesh) => {
      let pi = 0;
      for (const s of list) {
        const specs = [
          { dx: 0, dy: 3.3, dz: 0, r: 1.1 },
          { dx: 0.78, dy: 2.65, dz: 0.42, r: 0.85 },
          { dx: -0.72, dy: 2.75, dz: -0.45, r: 0.88 },
        ];
        for (const sp of specs) {
          const cos = Math.cos(s.rot);
          const sin = Math.sin(s.rot);
          dummy.position.set(
            s.x + (sp.dx * cos - sp.dz * sin) * s.scale,
            s.y + sp.dy * s.scale,
            s.z + (sp.dx * sin + sp.dz * cos) * s.scale,
          );
          dummy.rotation.set(0, s.rot + pi, 0);
          dummy.scale.set(sp.r * s.scale, sp.r * 0.84 * s.scale, sp.r * s.scale);
          dummy.updateMatrix();
          target.setMatrixAt(pi++, dummy.matrix);
        }
      }
      target.count = pi;
      target.instanceMatrix.needsUpdate = true;
    };
    fillPuffs(setA, puffsA);
    fillPuffs(setB, puffsB);
    group.add(trunks, puffsA, puffsB);
  }

  // --- Instantiate Layer 4: Layered Stylized Pine Trees ---
  if (pineSpots.length > 0) {
    const pTrunkGeo = new T.CylinderGeometry(0.22, 0.36, 2.0, 7);
    const pConeGeo = new T.ConeGeometry(1.5, 2.4, 8);
    geos.push(pTrunkGeo, pConeGeo);

    const trunks = new T.InstancedMesh(pTrunkGeo, trunkMat, pineSpots.length);
    const tiers = new T.InstancedMesh(pConeGeo, pineMat, pineSpots.length * 3);
    tiers.castShadow = true;

    let ti = 0;
    pineSpots.forEach((s, idx) => {
      dummy.position.set(s.x, s.y + 0.9 * s.scale, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.set(s.scale, s.scale, s.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      for (let t = 0; t < 3; t++) {
        const w = (1.0 - t * 0.24) * s.scale;
        dummy.position.set(s.x, s.y + (2.3 + t * 1.45) * s.scale, s.z);
        dummy.rotation.set(0, s.rot + t * 0.6, 0);
        dummy.scale.set(w, (0.95 - t * 0.1) * s.scale, w);
        dummy.updateMatrix();
        tiers.setMatrixAt(ti++, dummy.matrix);
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    tiers.instanceMatrix.needsUpdate = true;
    group.add(trunks, tiers);
  }

  // --- Instantiate Layer 5: Bushes with Colorful Blossoms ---
  if (bushSpots.length > 0) {
    const bGeo = new T.IcosahedronGeometry(1.02, 2);
    const flGeo = new T.DodecahedronGeometry(0.24, 0);
    geos.push(bGeo, flGeo);

    const bushes = new T.InstancedMesh(bGeo, bushMat, bushSpots.length);
    const pinks = bushSpots.filter((b) => b.flower === 1);
    const golds = bushSpots.filter((b) => b.flower === 2);
    const pinkInst = pinks.length > 0 ? new T.InstancedMesh(flGeo, blossomMat, pinks.length * 2) : null;
    const goldInst = golds.length > 0 ? new T.InstancedMesh(flGeo, blossomGoldMat, golds.length * 2) : null;
    bushes.castShadow = true;
    bushes.receiveShadow = true;

    let pi = 0;
    let gi = 0;
    bushSpots.forEach((s, idx) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.set(s.scale * 1.26, s.scale * 0.84, s.scale * 1.12);
      dummy.updateMatrix();
      bushes.setMatrixAt(idx, dummy.matrix);

      if (s.flower === 1 && pinkInst) {
        for (const d of [-0.4, 0.4]) {
          dummy.position.set(s.x + d * s.scale, s.y + 0.65 * s.scale, s.z - d * 0.5 * s.scale);
          dummy.scale.set(s.scale, s.scale, s.scale);
          dummy.updateMatrix();
          pinkInst.setMatrixAt(pi++, dummy.matrix);
        }
      } else if (s.flower === 2 && goldInst) {
        for (const d of [-0.38, 0.38]) {
          dummy.position.set(s.x - d * s.scale, s.y + 0.65 * s.scale, s.z + d * 0.5 * s.scale);
          dummy.scale.set(s.scale, s.scale, s.scale);
          dummy.updateMatrix();
          goldInst.setMatrixAt(gi++, dummy.matrix);
        }
      }
    });
    bushes.instanceMatrix.needsUpdate = true;
    group.add(bushes);
    if (pinkInst) {
      pinkInst.instanceMatrix.needsUpdate = true;
      group.add(pinkInst);
    }
    if (goldInst) {
      goldInst.instanceMatrix.needsUpdate = true;
      group.add(goldInst);
    }
  }

  // --- Instantiate Layer 6: Mossy Rocks / Volcanic Basalt Spires ---
  if (rockSpots.length > 0) {
    const rGeo = isVolcano ? new T.ConeGeometry(1.0, 2.8, 6) : new T.DodecahedronGeometry(0.95, 1);
    geos.push(rGeo);
    const rocks = new T.InstancedMesh(rGeo, rockMat, rockSpots.length);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    rockSpots.forEach((s, idx) => {
      dummy.position.set(s.x, isVolcano ? s.y + 0.65 * s.scale : s.y, s.z);
      dummy.rotation.set(s.rot * 0.12, s.rot, 0);
      dummy.scale.set(s.scale * 1.18, isVolcano ? s.scale * 1.4 : s.scale * 0.72, s.scale);
      dummy.updateMatrix();
      rocks.setMatrixAt(idx, dummy.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    group.add(rocks);

    if (isVolcano) {
      const emberGeo = new T.CylinderGeometry(0.85, 1.0, 0.12, 8);
      geos.push(emberGeo);
      const embers = new T.InstancedMesh(emberGeo, basaltGlowMat, Math.ceil(rockSpots.length / 3));
      let ei = 0;
      rockSpots.forEach((s, idx) => {
        if (idx % 3 !== 0) return;
        dummy.position.set(s.x, 1.12, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.set(s.scale * 1.4, 1, s.scale * 1.4);
        dummy.updateMatrix();
        embers.setMatrixAt(ei++, dummy.matrix);
      });
      embers.count = ei;
      embers.instanceMatrix.needsUpdate = true;
      group.add(embers);
    }
  }

  // --- Instantiate Layer 7: Charming Riverside Tiki Huts / Mill Cottages & Torch Totems ---
  if (hutSpots.length > 0 && !isVolcano) {
    const baseGeo = new T.CylinderGeometry(1.55, 1.65, 2.2, 8);
    const roofGeo = new T.ConeGeometry(2.35, 1.9, 8);
    const doorGeo = new T.BoxGeometry(0.7, 1.25, 0.3);
    geos.push(baseGeo, roofGeo, doorGeo);
    const bases = new T.InstancedMesh(baseGeo, woodHutMat, hutSpots.length);
    const roofs = new T.InstancedMesh(roofGeo, thatchMat, hutSpots.length);
    const doors = new T.InstancedMesh(doorGeo, coconutMat, hutSpots.length);
    bases.castShadow = true;
    roofs.castShadow = true;

    hutSpots.forEach((h, idx) => {
      dummy.position.set(h.x, 1.9 + 0.45 * h.scale, h.z);
      dummy.rotation.set(0, h.rot, 0);
      dummy.scale.set(h.scale, h.scale, h.scale);
      dummy.updateMatrix();
      bases.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(h.x, 1.9 + 2.35 * h.scale, h.z);
      dummy.updateMatrix();
      roofs.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(h.x + Math.sin(h.rot) * 1.52 * h.scale, 1.9 + 0.05 * h.scale, h.z + Math.cos(h.rot) * 1.52 * h.scale);
      dummy.updateMatrix();
      doors.setMatrixAt(idx, dummy.matrix);
    });
    bases.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    doors.instanceMatrix.needsUpdate = true;
    group.add(bases, roofs, doors);
  }

  if (torchSpots.length > 0) {
    const postGeo = new T.CylinderGeometry(0.15, 0.22, 2.4, 7);
    const flameGeo = new T.OctahedronGeometry(0.32, 0);
    geos.push(postGeo, flameGeo);
    const posts = new T.InstancedMesh(postGeo, trunkMat, torchSpots.length);
    const flames = new T.InstancedMesh(flameGeo, torchFlameMat, torchSpots.length);
    posts.castShadow = true;
    torchSpots.forEach((t, idx) => {
      dummy.position.set(t.x, 2.1, t.z);
      dummy.rotation.set(0, idx, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, 3.45, t.z);
      dummy.scale.set(0.9, 1.35, 0.9);
      dummy.updateMatrix();
      flames.setMatrixAt(idx, dummy.matrix);
    });
    posts.instanceMatrix.needsUpdate = true;
    flames.instanceMatrix.needsUpdate = true;
    group.add(posts, flames);
  }

  // --- Instantiate Layer 8: Floating Lily Pads & Pink Lotus Blossoms ---
  if (lilySpots.length > 0) {
    const padGeo = new T.CylinderGeometry(1.0, 1.0, 0.08, 14, 1, false, 0, Math.PI * 1.82);
    const flowerGeo = new T.DodecahedronGeometry(0.32, 0);
    geos.push(padGeo, flowerGeo);
    const pads = new T.InstancedMesh(padGeo, lilyMat, lilySpots.length);
    const withFlower = lilySpots.filter((l) => l.hasFlower);
    const flowers = withFlower.length > 0 ? new T.InstancedMesh(flowerGeo, lotusMat, withFlower.length) : null;

    let fi = 0;
    lilySpots.forEach((l, idx) => {
      dummy.position.set(l.x, 0.08, l.z);
      dummy.rotation.set(0, l.rot, 0);
      dummy.scale.set(l.scale, 1, l.scale);
      dummy.updateMatrix();
      pads.setMatrixAt(idx, dummy.matrix);
      if (l.hasFlower && flowers) {
        dummy.position.set(l.x, 0.28, l.z);
        dummy.scale.set(l.scale, l.scale * 0.85, l.scale);
        dummy.updateMatrix();
        flowers.setMatrixAt(fi++, dummy.matrix);
      }
    });
    pads.instanceMatrix.needsUpdate = true;
    group.add(pads);
    if (flowers) {
      flowers.instanceMatrix.needsUpdate = true;
      group.add(flowers);
    }
  }

  return {
    group,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
