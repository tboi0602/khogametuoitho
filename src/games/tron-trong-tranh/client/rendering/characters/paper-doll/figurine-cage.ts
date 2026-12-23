import * as T from "three";
import type { Bone } from "../../../../logic/doll";
import type { Quad, QuadMesh, Vec3 } from "./catmull-clark";

type Frame = {
  o: T.Vector3;
  x: T.Vector3;
  y: T.Vector3;
  z: T.Vector3;
};

/** Extract ordered connected polyline points from a limb's bones. */
function chainPoints(bones: Bone[]): T.Vector3[] {
  if (!bones.length) return [];
  const pts: T.Vector3[] = [new T.Vector3(bones[0].x, bones[0].y, bones[0].z)];
  for (const b of bones) {
    const s = new T.Vector3(b.x, b.y, b.z);
    const e = new T.Vector3(b.x + b.dx, b.y + b.dy, b.z + b.dz);
    if (pts[pts.length - 1].distanceTo(s) > 0.015) pts.push(s);
    if (pts[pts.length - 1].distanceTo(e) > 1e-4) pts.push(e);
  }
  return pts;
}

/**
 * Sample a piecewise-linear polyline with smooth Quadratic Bezier fillets at interior bends,
 * returning evenly spaced points and exact analytical unit tangents.
 */
function sampleFilletPath(
  pts: T.Vector3[],
  filletFrac: number,
  maxFillet: number,
  totalSamples: number,
): { points: T.Vector3[]; tangents: T.Vector3[] } {
  const curve = new T.CurvePath<T.Vector3>();
  let cursor = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const dPrev = curr.distanceTo(prev);
    const dNext = next.distanceTo(curr);
    const fillet = Math.min(dPrev * filletFrac, dNext * filletFrac, maxFillet);
    const pIn = curr.clone().lerp(prev, dPrev > 1e-4 ? fillet / dPrev : 0);
    const pOut = curr.clone().lerp(next, dNext > 1e-4 ? fillet / dNext : 0);
    if (cursor.distanceTo(pIn) > 1e-4) {
      curve.add(new T.LineCurve3(cursor.clone(), pIn.clone()));
    }
    curve.add(new T.QuadraticBezierCurve3(pIn, curr.clone(), pOut));
    cursor = pOut;
  }
  const last = pts[pts.length - 1];
  if (cursor.distanceTo(last) > 1e-4) {
    curve.add(new T.LineCurve3(cursor.clone(), last.clone()));
  }

  const points: T.Vector3[] = [];
  const tangents: T.Vector3[] = [];
  for (let i = 0; i <= totalSamples; i++) {
    const u = i / totalSamples;
    points.push(curve.getPointAt(u));
    tangents.push(curve.getTangentAt(u).normalize());
  }
  return { points, tangents };
}

/**
 * Compute the 5 vertical torso cross-section frames (iy = 0..4: crotch, waist, armpit, mid-shoulder, shoulder-top)
 * plus torso half-width and half-depth, supporting both standard upright/reoriented poses
 * and curved-spine poses (bridge, dogeza, curled, L-bend, low plank).
 */
function buildTorsoFrames(torsoBones: Bone[]): {
  frames: Frame[];
  halfW: number;
  halfD: number;
} {
  // Standard poses have [neck, centerSpine, leftBolster, rightBolster]
  if (torsoBones.length >= 4) {
    const spine = torsoBones[1];
    const left = torsoBones[2];
    const right = torsoBones[3];

    const sA = new T.Vector3(spine.x, spine.y, spine.z);
    const sB = new T.Vector3(
      spine.x + spine.dx,
      spine.y + spine.dy,
      spine.z + spine.dz,
    );
    const yAxis = sB.clone().sub(sA).normalize();
    const lMid = new T.Vector3(
      left.x + left.dx * 0.5,
      left.y + left.dy * 0.5,
      left.z + left.dz * 0.5,
    );
    const rMid = new T.Vector3(
      right.x + right.dx * 0.5,
      right.y + right.dy * 0.5,
      right.z + right.dz * 0.5,
    );
    const xAxis = rMid.clone().sub(lMid);
    xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis)).normalize();
    const zAxis = new T.Vector3().crossVectors(xAxis, yAxis).normalize();

    const spineLen = sA.distanceTo(sB);
    // Span from crotch arch (slightly below spine bottom) up to shoulder top (above spine top)
    // Tuned for Catmull-Clark Level-2 limit surface matching the official figurine proportions!
    const botOrigin = sA.clone().addScaledVector(yAxis, -0.056);
    const topOrigin = sB.clone().addScaledVector(yAxis, 0.088);
    const fullH = botOrigin.distanceTo(topOrigin);

    // 5 vertical levels: [0=crotch, 1=waist, 2=armpit, 3=midShoulder, 4=shoulderTop]
    const fracs = [0.0, 0.32, 0.64, 0.82, 1.0];
    const frames: Frame[] = fracs.map((f) => ({
      o: botOrigin.clone().addScaledVector(yAxis, f * fullH),
      x: xAxis.clone(),
      y: yAxis.clone(),
      z: zAxis.clone(),
    }));

    const halfW = Math.max(0.124, (lMid.distanceTo(rMid) * 0.5 + left.r) * 1.12);
    const halfD = Math.max(0.080, spine.r * 1.04);
    void spineLen;
    return { frames, halfW, halfD };
  }

  // Curved-spine sculptural poses (Uốn cầu, Cuộn tròn, Gập chữ L, Lạy sát sàn, Plank thấp)
  const thickBones = torsoBones.filter((b) => b.r >= 0.07);
  const useBones = thickBones.length ? thickBones : torsoBones;
  const pts = chainPoints(useBones);
  if (pts.length < 2) {
    const o = pts[0] ?? new T.Vector3(0, 0.4, 0);
    const base: Frame = {
      o,
      x: new T.Vector3(1, 0, 0),
      y: new T.Vector3(0, 1, 0),
      z: new T.Vector3(0, 0, 1),
    };
    return { frames: [base, base, base, base, base], halfW: 0.122, halfD: 0.08 };
  }

  // Extend spine ends slightly so torso covers hips & shoulder caps smoothly
  const startTan = pts[1].clone().sub(pts[0]).normalize();
  const endTan = pts[pts.length - 1]
    .clone()
    .sub(pts[pts.length - 2])
    .normalize();
  const extPts = [
    pts[0].clone().addScaledVector(startTan, -0.045),
    ...pts.slice(1, -1),
    pts[pts.length - 1].clone().addScaledVector(endTan, 0.045),
  ];

  let curve: T.Curve<T.Vector3>;
  if (extPts.length === 2) {
    curve = new T.LineCurve3(extPts[0], extPts[1]);
  } else if (extPts.length === 3) {
    curve = new T.QuadraticBezierCurve3(extPts[0], extPts[1], extPts[2]);
  } else {
    curve = new T.CatmullRomCurve3(extPts);
  }

  const fracs = [0.0, 0.28, 0.62, 0.81, 1.0];
  const xAxis = new T.Vector3(1, 0, 0);
  const frames: Frame[] = fracs.map((f) => {
    const o = curve.getPointAt(f);
    const yAxis = curve.getTangentAt(f).normalize();
    const x = xAxis.clone().addScaledVector(yAxis, -xAxis.dot(yAxis)).normalize();
    const z = new T.Vector3().crossVectors(x, yAxis).normalize();
    return { o, x, y: yAxis, z };
  });

  const avgR = useBones.reduce((s, b) => s + b.r, 0) / useBones.length;
  return {
    frames,
    halfW: Math.max(0.118, avgR * 1.32),
    halfD: Math.max(0.082, avgR * 0.96),
  };
}

/**
 * Builds ONE watertight, pure-quad manifold control cage for the porcelain figurine
 * directly from `rig: Bone[]`. Designed specifically for 2-level Catmull-Clark Subdivision:
 * - Seamless molded torso flowing flush into rounded shoulders, arms, waist, hips, and legs
 * - Clean narrow vertical separation between arms & waist and between left & right legs
 * - Tucked collar crease + smooth quad-sphere head (zero giraffe neck)
 * - Softly chamfered flat vinyl-figurine soles on standing poses
 */
export function buildFigurineCage(rig: Bone[], flatFeet = true): QuadMesh {
  const byRegion: Bone[][] = [[], [], [], [], [], []];
  for (const b of rig) {
    if (b.index >= 0 && b.index < 6) byRegion[b.index].push(b);
  }

  const verts: Vec3[] = [];
  const quads: Quad[] = [];
  const regions: number[] = [];

  function addV(v: T.Vector3): number {
    verts.push([v.x, v.y, v.z]);
    return verts.length - 1;
  }
  function addQ(a: number, b: number, c: number, d: number, region: number) {
    quads.push([a, b, c, d]);
    regions.push(region);
  }

  // ---------------------------------------------------------------------------
  // 1. WATER-TIGHT TORSO SHELL (iy = 0..4, ix = 0..5, iz = 0..2)
  // ---------------------------------------------------------------------------
  const { frames, halfW, halfD } = buildTorsoFrames(byRegion[1]);

  // X stations across torso: [-W, -0.52*W, -gap, +gap, +0.52*W, +W]
  // Inner leg gap stays razor-crisp (~0.011 after Catmull-Clark!) while outer torso aligns flush with outer legs!
  const crotchHalfGap = 0.008;
  const xBase = [
    -halfW,
    -halfW * 0.54,
    -crotchHalfGap,
    crotchHalfGap,
    halfW * 0.54,
    halfW,
  ];
  const zBase = [-halfD, 0, halfD];

  // Subtle organic torso profile modulation (slightly rounded chest/shoulders, softly tucked collar)
  const wScale = [1.0, 0.99, 1.01, 1.02, 0.96];
  const dScale = [0.95, 1.02, 1.04, 0.98, 0.84];

  const Tgrid: number[][][] = [];
  for (let iy = 0; iy < 5; iy++) {
    const f = frames[iy];
    const ws = wScale[iy];
    const ds = dScale[iy];
    const layer: number[][] = [];
    for (let ix = 0; ix < 6; ix++) {
      const col: number[] = [];
      for (let iz = 0; iz < 3; iz++) {
        // Only surface vertices exist (interior points of the 5x4x2 grid aren't used)
        const isInterior =
          iy > 0 && iy < 4 && ix > 0 && ix < 5 && iz === 1;
        if (isInterior) {
          col.push(-1);
          continue;
        }
        let lx = xBase[ix] * ws;
        let lz = zBase[iz] * ds;
        let ly = 0;

        // Soft octagonal rounding of the 4 vertical corners (ix=0,5 and iz=0,2)
        if ((ix === 0 || ix === 5) && (iz === 0 || iz === 2)) {
          lx *= 0.86;
          lz *= 0.78;
        }
        // Subtle rounded front/back fullness along mid-chest & center line
        if ((ix === 2 || ix === 3) && (iz === 0 || iz === 2)) {
          lz *= 1.04;
        }
        // Gently round the outer shoulder corners downward (iy=4, ix=0 or 5)
        if (iy === 4 && (ix === 0 || ix === 5)) {
          ly -= 0.018;
        }
        // Pull neck-socket inner ring slightly snugger horizontally for a tight collar crease
        if (iy === 4 && ix >= 1 && ix <= 4) {
          lx *= 0.86;
          lz *= 0.82;
          ly += 0.004;
        }
        // Pull crotch center bridge gently up into a clean rounded arch while keeping front/back belly smooth
        if (iy === 0 && (ix === 2 || ix === 3)) {
          ly += 0.010;
        }

        const p = f.o
          .clone()
          .addScaledVector(f.x, lx)
          .addScaledVector(f.y, ly)
          .addScaledVector(f.z, lz);
        col.push(addV(p));
      }
      layer.push(col);
    }
    Tgrid.push(layer);
  }

  // Front face (iz = 2, normal +Z): 5 x 4 = 20 quads
  for (let iy = 0; iy < 4; iy++) {
    for (let ix = 0; ix < 5; ix++) {
      addQ(
        Tgrid[iy][ix][2],
        Tgrid[iy][ix + 1][2],
        Tgrid[iy + 1][ix + 1][2],
        Tgrid[iy + 1][ix][2],
        1,
      );
    }
  }
  // Back face (iz = 0, normal -Z): 5 x 4 = 20 quads
  for (let iy = 0; iy < 4; iy++) {
    for (let ix = 0; ix < 5; ix++) {
      addQ(
        Tgrid[iy][ix + 1][0],
        Tgrid[iy][ix][0],
        Tgrid[iy + 1][ix][0],
        Tgrid[iy + 1][ix + 1][0],
        1,
      );
    }
  }
  // Lower right side waist (ix = 5, iy = 0..1, normal +X): 4 quads (iy=2..3 is Right Arm socket)
  for (let iy = 0; iy < 2; iy++) {
    for (let iz = 0; iz < 2; iz++) {
      addQ(
        Tgrid[iy][5][iz + 1],
        Tgrid[iy][5][iz],
        Tgrid[iy + 1][5][iz],
        Tgrid[iy + 1][5][iz + 1],
        1,
      );
    }
  }
  // Lower left side waist (ix = 0, iy = 0..1, normal -X): 4 quads (iy=2..3 is Left Arm socket)
  for (let iy = 0; iy < 2; iy++) {
    for (let iz = 0; iz < 2; iz++) {
      addQ(
        Tgrid[iy][0][iz],
        Tgrid[iy][0][iz + 1],
        Tgrid[iy + 1][0][iz + 1],
        Tgrid[iy + 1][0][iz],
        1,
      );
    }
  }
  // Top left & right shoulder caps (iy = 4, ix = 0 and ix = 4, normal +Y): 4 quads (ix=1..3 is Neck socket)
  for (const ix of [0, 4]) {
    for (let iz = 0; iz < 2; iz++) {
      addQ(
        Tgrid[4][ix][iz + 1],
        Tgrid[4][ix + 1][iz + 1],
        Tgrid[4][ix + 1][iz],
        Tgrid[4][ix][iz],
        1,
      );
    }
  }
  // Bottom crotch arch bridge (iy = 0, ix = 2, normal -Y): 2 quads (ix=0..1 Left Leg, ix=3..4 Right Leg)
  for (let iz = 0; iz < 2; iz++) {
    addQ(
      Tgrid[0][2][iz],
      Tgrid[0][3][iz],
      Tgrid[0][3][iz + 1],
      Tgrid[0][2][iz + 1],
      1,
    );
  }

  // ---------------------------------------------------------------------------
  // 2. SEAMLESS TUCKED NECK & QUAD-SPHERE HEAD (10-vertex ring from iy=4, ix=1..4)
  // ---------------------------------------------------------------------------
  const headBone = byRegion[0][0];
  const topFrame = frames[4];
  const neckSocket: number[] = [
    Tgrid[4][4][1], // 0: +X
    Tgrid[4][4][0], // 1: +X, -Z
    Tgrid[4][3][0], // 2: +x, -Z
    Tgrid[4][2][0], // 3: -x, -Z
    Tgrid[4][1][0], // 4: -X, -Z
    Tgrid[4][1][1], // 5: -X
    Tgrid[4][1][2], // 6: -X, +Z
    Tgrid[4][2][2], // 7: -x, +Z
    Tgrid[4][3][2], // 8: +x, +Z
    Tgrid[4][4][2], // 9: +X, +Z
  ];

  // Exact angular distribution of the 10 vertices in (U=+X, V=-Z) plane
  const neckAngles = [
    0,
    Math.PI * 0.2,
    Math.PI * 0.4,
    Math.PI * 0.6,
    Math.PI * 0.8,
    Math.PI,
    Math.PI * 1.2,
    Math.PI * 1.4,
    Math.PI * 1.6,
    Math.PI * 1.8,
  ];

  const headCenter = headBone
    ? new T.Vector3(
        headBone.x + headBone.dx * 0.5,
        headBone.y + headBone.dy * 0.5,
        headBone.z + headBone.dz * 0.5,
      )
    : topFrame.o.clone().addScaledVector(topFrame.y, 0.145);
  const headR = headBone ? headBone.r : 0.112;

  // Build head orthonormal frame (headU ≈ +X, headV ≈ -Z, headN = axis from collar to head center)
  const headN = headCenter.clone().sub(topFrame.o);
  if (headN.lengthSq() < 1e-6) headN.copy(topFrame.y);
  else headN.normalize();
  const qHead = new T.Quaternion().setFromUnitVectors(topFrame.y, headN);
  const headU = topFrame.x.clone().applyQuaternion(qHead).normalize();
  const headV = new T.Vector3().crossVectors(headN, headU).normalize();
  // Verify headU x headV == headN: (headN x headU) = headV => headU x headV = headN! ✓

  // Scale up cage radius by ~1.125 so Catmull-Clark Level-2 limit sphere matches exact `headR`!
  const sphereR = headR * 1.135;
  // Compact tucked collar ring right where head meets shoulders (creates the crisp porcelain collar crease!)
  const collarBase = headCenter.clone().addScaledVector(headN, -headR * 1.02);
  const collarR = headR * 0.50;

  const headRings: { center: T.Vector3; radius: number; region: number }[] = [
    // Ring 1: tight porcelain collar groove right beneath chin
    { center: collarBase, radius: collarR, region: 1 },
    // Ring 2: lower cheek/jaw transition into sphere
    {
      center: headCenter.clone().addScaledVector(headN, -sphereR * 0.72),
      radius: sphereR * 0.74,
      region: 0,
    },
    // Ring 3: lower-mid sphere
    {
      center: headCenter.clone().addScaledVector(headN, -sphereR * 0.24),
      radius: sphereR * 0.99,
      region: 0,
    },
    // Ring 4: upper-mid sphere
    {
      center: headCenter.clone().addScaledVector(headN, sphereR * 0.34),
      radius: sphereR * 0.95,
      region: 0,
    },
    // Ring 5: upper crown perimeter
    {
      center: headCenter.clone().addScaledVector(headN, sphereR * 0.78),
      radius: sphereR * 0.62,
      region: 0,
    },
  ];

  let prevRing = neckSocket;
  for (const ring of headRings) {
    const nextRing: number[] = [];
    for (let k = 0; k < 10; k++) {
      const a = neckAngles[k];
      const p = ring.center
        .clone()
        .addScaledVector(headU, Math.cos(a) * ring.radius)
        .addScaledVector(headV, Math.sin(a) * ring.radius);
      nextRing.push(addV(p));
    }
    for (let k = 0; k < 10; k++) {
      const k1 = (k + 1) % 10;
      addQ(prevRing[k], prevRing[k1], nextRing[k1], nextRing[k], ring.region);
    }
    prevRing = nextRing;
  }

  // Close head crown with a smooth 3x2 quad cap matching the 10-vertex ring
  const crownTop = headCenter.clone().addScaledVector(headN, sphereR * 1.02);
  const crownLeft = addV(
    crownTop.clone().addScaledVector(headU, -sphereR * 0.21),
  );
  const crownRight = addV(
    crownTop.clone().addScaledVector(headU, sphereR * 0.21),
  );
  const crownGrid: number[][] = [
    [prevRing[6], prevRing[5], prevRing[4]], // u=0 (-X): front, mid, back
    [prevRing[7], crownLeft, prevRing[3]], // u=1 (-x)
    [prevRing[8], crownRight, prevRing[2]], // u=2 (+x)
    [prevRing[9], prevRing[0], prevRing[1]], // u=3 (+X)
  ];
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 2; v++) {
      addQ(
        crownGrid[u][v],
        crownGrid[u + 1][v],
        crownGrid[u + 1][v + 1],
        crownGrid[u][v + 1],
        0,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 3. HELPER: SEAMLESS 8-SIDED PARALLEL-TRANSPORTED LIMB EXTRUSION
  // ---------------------------------------------------------------------------
  function extrudeLimb(
    socketVerts: number[],
    u0: T.Vector3,
    v0: T.Vector3,
    n0: T.Vector3,
    bones: Bone[],
    region: number,
    isLeg: boolean,
  ) {
    // Compute exact socket center from the 8 boundary vertices
    const socketCenter = new T.Vector3();
    for (const vi of socketVerts) {
      socketCenter.x += verts[vi][0];
      socketCenter.y += verts[vi][1];
      socketCenter.z += verts[vi][2];
    }
    socketCenter.multiplyScalar(1 / 8);

    const rawPts = chainPoints(bones);
    const boneR = bones.length ? bones[bones.length - 1].r : isLeg ? 0.05 : 0.045;
    // Compensate Catmull-Clark Level-2 octagonal shrinking (~1.13x) so final plush limb girth matches Image 2!
    const limbR = isLeg ? Math.max(0.061, boneR * 1.24) : Math.max(0.055, boneR * 1.22);

    if (rawPts.length < 2) return;

    // Build smooth centerline starting cleanly from socketCenter, preserving all bends
    // Drop the internal bone start point if it lies deep inside the torso behind the socket
    const limbPts: T.Vector3[] = [socketCenter.clone()];
    for (let i = 1; i < rawPts.length; i++) {
      if (rawPts[i].distanceTo(limbPts[limbPts.length - 1]) > 0.025) {
        limbPts.push(rawPts[i].clone());
      }
    }
    if (limbPts.length < 2) limbPts.push(rawPts[rawPts.length - 1].clone());

    // If the first limb segment turns sharply out of the socket (> 56°, e.g. hanging arms turning 90° down
    // from +X shoulder, or seated legs turning 90° forward from -Y pelvis), insert a smooth shoulder/hip
    // arc waypoint slightly outside the socket along n0 so there is ZERO pinching or waist webbing!
    // Gentle diagonal poses like Star-X (~32°) remain straight and kink-free!
    const firstDir = limbPts[1].clone().sub(socketCenter);
    const firstDist = firstDir.length();
    if (firstDist > 1e-4) {
      firstDir.divideScalar(firstDist);
      const align = n0.dot(firstDir);
      if (align < 0.55 && limbPts.length === 2) {
        const outProj = Math.max(
          isLeg ? 0.036 : 0.048,
          Math.min(0.068, limbPts[1].clone().sub(socketCenter).dot(n0)),
        );
        const corner = socketCenter.clone().addScaledVector(n0, outProj);
        if (corner.distanceTo(limbPts[1]) > 0.04) {
          limbPts.splice(1, 0, corner);
        }
      } else if (align < 0.52 && limbPts.length >= 3) {
        const proj = limbPts[1].clone().sub(socketCenter).dot(n0);
        if (proj < 0.025) {
          const corner = socketCenter
            .clone()
            .addScaledVector(n0, isLeg ? 0.036 : 0.046);
          limbPts.splice(1, 0, corner);
        }
      }
    }

    const lastPt = limbPts[limbPts.length - 1];
    const footAtFloor = isLeg && flatFeet && lastPt.y <= boneR + 0.032;

    // Sample smooth Bezier-filleted path with a FIXED ring count (8) across ALL poses
    // and running rigs so every limb ALWAYS keeps the exact same quad count & UV grid!
    const { points, tangents } = sampleFilletPath(
      limbPts,
      0.38,
      limbR * 1.45,
      8,
    );

    // Parallel-transport (Bishop frame) starting from socket's exact (u0, v0, n0)
    const curU = u0.clone().normalize();
    const curV = v0.clone().normalize();
    const curN = n0.clone().normalize();

    let prev = socketVerts;
    const totalRings = points.length - 1;

    for (let i = 1; i <= totalRings; i++) {
      const center = points[i];
      const nextN = tangents[i];
      const q = new T.Quaternion().setFromUnitVectors(curN, nextN);
      curU.applyQuaternion(q).normalize();
      curN.copy(nextN);
      curV.crossVectors(curN, curU).normalize();
      // Re-orthogonalize curU = curV x curN -> guarantees curU x curV == curN!
      curU.crossVectors(curV, curN).normalize();

      // Subtle organic radius taper near shoulder/hip fillet and wrist/ankle
      const frac = i / totalRings;
      let r = limbR;
      if (i === 1) {
        // Gentle fillet transition right outside the torso socket
        r = limbR * (isLeg ? 1.03 : 1.02);
      } else if (frac > 0.85 && !footAtFloor) {
        // Very slight natural roundness toward wrist/hand
        r = limbR * 0.96;
      }

      const ring: number[] = [];
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const p = center
          .clone()
          .addScaledVector(curU, Math.cos(ang) * r)
          .addScaledVector(curV, Math.sin(ang) * r);
        ring.push(addV(p));
      }

      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) & 7;
        addQ(prev[k], prev[k1], ring[k1], ring[k], region);
      }
      prev = ring;
    }

    // End cap: either softly-chamfered flat vinyl figurine sole (standing feet) OR smooth hemisphere dome!
    const tipBase = points[totalRings];
    if (footAtFloor) {
      // Push tip cleanly to y = 0.002 with a tight support ring -> crisp flat vinyl figurine foot!
      const soleY = 0.002;
      const bevelY = Math.max(soleY + 0.014, tipBase.y - limbR * 0.62);
      const bevelRing: number[] = [];
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const p = tipBase
          .clone()
          .addScaledVector(curU, Math.cos(ang) * limbR * 0.92)
          .addScaledVector(curV, Math.sin(ang) * limbR * 0.92);
        p.y = bevelY;
        bevelRing.push(addV(p));
      }
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) & 7;
        addQ(prev[k], prev[k1], bevelRing[k1], bevelRing[k], region);
      }
      prev = bevelRing;

      const soleRing: number[] = [];
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const p = tipBase
          .clone()
          .addScaledVector(curU, Math.cos(ang) * limbR * 0.72)
          .addScaledVector(curV, Math.sin(ang) * limbR * 0.72);
        p.y = soleY;
        soleRing.push(addV(p));
      }
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) & 7;
        addQ(prev[k], prev[k1], soleRing[k1], soleRing[k], region);
      }
      prev = soleRing;

      const soleCenter = addV(new T.Vector3(tipBase.x, soleY, tipBase.z));
      closeCap2x2(prev, soleCenter, region);
    } else {
      // Smooth rounded vinyl dome tip with 2 rings + 2x2 cap (same exact 20-quad count as flat-sole cap
      // so UV tile layout is 100% identical across standing, lying, sprinting and every pose!).
      const midDomeRing: number[] = [];
      const midDomePos = tipBase.clone().addScaledVector(curN, limbR * 0.36);
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const p = midDomePos
          .clone()
          .addScaledVector(curU, Math.cos(ang) * limbR * 0.88)
          .addScaledVector(curV, Math.sin(ang) * limbR * 0.88);
        midDomeRing.push(addV(p));
      }
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) & 7;
        addQ(prev[k], prev[k1], midDomeRing[k1], midDomeRing[k], region);
      }
      prev = midDomeRing;

      const domeRing: number[] = [];
      const domePos = tipBase.clone().addScaledVector(curN, limbR * 0.72);
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const p = domePos
          .clone()
          .addScaledVector(curU, Math.cos(ang) * limbR * 0.58)
          .addScaledVector(curV, Math.sin(ang) * limbR * 0.58);
        domeRing.push(addV(p));
      }
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) & 7;
        addQ(prev[k], prev[k1], domeRing[k1], domeRing[k], region);
      }
      prev = domeRing;

      const capCenter = addV(
        tipBase.clone().addScaledVector(curN, limbR * 0.98),
      );
      closeCap2x2(prev, capCenter, region);
    }
  }

  /** Close an 8-vertex CCW ring with a clean 2x2 quad cap (4 quads, zero triangles). */
  function closeCap2x2(ring: number[], centerIdx: number, region: number) {
    // ring[k] lies at angle k*45° in (U, V):
    // (-1,-1)=5, (0,-1)=6, (+1,-1)=7
    // (-1, 0)=4, (0, 0)=C, (+1, 0)=0
    // (-1,+1)=3, (0,+1)=2, (+1,+1)=1
    const g = [
      [ring[5], ring[4], ring[3]], // u=-1
      [ring[6], centerIdx, ring[2]], // u=0
      [ring[7], ring[0], ring[1]], // u=+1
    ];
    for (let u = 0; u < 2; u++) {
      for (let v = 0; v < 2; v++) {
        addQ(g[u][v], g[u + 1][v], g[u + 1][v + 1], g[u][v + 1], region);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. EXTRUDE ALL 4 LIMBS FROM THEIR EXACT TORSO SOCKETS
  // ---------------------------------------------------------------------------
  const shoulderFrame = frames[3];
  const hipFrame = frames[0];

  // Right Arm (region 4): ix=5, iy=2..4, iz=0..2, N=+X, U=-Z, V=+Y
  const rightArmSocket = [
    Tgrid[3][5][0],
    Tgrid[4][5][0],
    Tgrid[4][5][1],
    Tgrid[4][5][2],
    Tgrid[3][5][2],
    Tgrid[2][5][2],
    Tgrid[2][5][1],
    Tgrid[2][5][0],
  ];
  extrudeLimb(
    rightArmSocket,
    shoulderFrame.z.clone().negate(),
    shoulderFrame.y.clone(),
    shoulderFrame.x.clone(),
    byRegion[4],
    4,
    false,
  );

  // Left Arm (region 2): ix=0, iy=2..4, iz=0..2, N=-X, U=+Z, V=+Y
  const leftArmSocket = [
    Tgrid[3][0][2],
    Tgrid[4][0][2],
    Tgrid[4][0][1],
    Tgrid[4][0][0],
    Tgrid[3][0][0],
    Tgrid[2][0][0],
    Tgrid[2][0][1],
    Tgrid[2][0][2],
  ];
  extrudeLimb(
    leftArmSocket,
    shoulderFrame.z.clone(),
    shoulderFrame.y.clone(),
    shoulderFrame.x.clone().negate(),
    byRegion[2],
    2,
    false,
  );

  // Left Leg (region 3): iy=0, ix=0..2, iz=0..2, N=-Y, U=+X, V=+Z
  const leftLegSocket = [
    Tgrid[0][2][1],
    Tgrid[0][2][2],
    Tgrid[0][1][2],
    Tgrid[0][0][2],
    Tgrid[0][0][1],
    Tgrid[0][0][0],
    Tgrid[0][1][0],
    Tgrid[0][2][0],
  ];
  extrudeLimb(
    leftLegSocket,
    hipFrame.x.clone(),
    hipFrame.z.clone(),
    hipFrame.y.clone().negate(),
    byRegion[3],
    3,
    true,
  );

  // Right Leg (region 5): iy=0, ix=3..5, iz=0..2, N=-Y, U=+X, V=+Z
  const rightLegSocket = [
    Tgrid[0][5][1],
    Tgrid[0][5][2],
    Tgrid[0][4][2],
    Tgrid[0][3][2],
    Tgrid[0][3][1],
    Tgrid[0][3][0],
    Tgrid[0][4][0],
    Tgrid[0][5][0],
  ];
  extrudeLimb(
    rightLegSocket,
    hipFrame.x.clone(),
    hipFrame.z.clone(),
    hipFrame.y.clone().negate(),
    byRegion[5],
    5,
    true,
  );

  return { verts, quads, regions };
}
