import * as T from "three";

export type Vec3 = [number, number, number];
export type Quad = [number, number, number, number];

export type QuadMesh = {
  verts: Vec3[];
  quads: Quad[];
  regions: number[];
};

function edgeKey(a: number, b: number): number {
  return a < b ? a * 1048576 + b : b * 1048576 + a;
}

/**
 * Performs one exact Catmull-Clark subdivision step on a closed manifold pure-quad mesh.
 * Produces 4 smooth child quads per parent quad, inheriting parent body-region tags.
 */
export function catmullClarkStep(mesh: QuadMesh): QuadMesh {
  const { verts, quads, regions } = mesh;
  const nVerts = verts.length;
  const nFaces = quads.length;

  // 1. Face points: centroid of each quad
  const facePoints: Vec3[] = new Array(nFaces);
  for (let f = 0; f < nFaces; f++) {
    const [a, b, c, d] = quads[f];
    const va = verts[a],
      vb = verts[b],
      vc = verts[c],
      vd = verts[d];
    facePoints[f] = [
      (va[0] + vb[0] + vc[0] + vd[0]) * 0.25,
      (va[1] + vb[1] + vc[1] + vd[1]) * 0.25,
      (va[2] + vb[2] + vc[2] + vd[2]) * 0.25,
    ];
  }

  // 2. Collect edges and vertex-face / vertex-edge incidence
  type EdgeRec = { a: number; b: number; f0: number; f1: number; idx: number };
  const edges = new Map<number, EdgeRec>();
  const edgeList: EdgeRec[] = [];

  const vFaceSumX = new Float64Array(nVerts);
  const vFaceSumY = new Float64Array(nVerts);
  const vFaceSumZ = new Float64Array(nVerts);
  const vFaceCnt = new Int32Array(nVerts);

  const vEdgeMidSumX = new Float64Array(nVerts);
  const vEdgeMidSumY = new Float64Array(nVerts);
  const vEdgeMidSumZ = new Float64Array(nVerts);
  const vEdgeCnt = new Int32Array(nVerts);

  for (let f = 0; f < nFaces; f++) {
    const q = quads[f];
    const fp = facePoints[f];
    for (let k = 0; k < 4; k++) {
      const a = q[k];
      const b = q[(k + 1) & 3];
      vFaceSumX[a] += fp[0];
      vFaceSumY[a] += fp[1];
      vFaceSumZ[a] += fp[2];
      vFaceCnt[a]++;

      const ek = edgeKey(a, b);
      let rec = edges.get(ek);
      if (!rec) {
        rec = { a, b, f0: f, f1: -1, idx: edgeList.length };
        edges.set(ek, rec);
        edgeList.push(rec);
        const mx = (verts[a][0] + verts[b][0]) * 0.5;
        const my = (verts[a][1] + verts[b][1]) * 0.5;
        const mz = (verts[a][2] + verts[b][2]) * 0.5;
        vEdgeMidSumX[a] += mx;
        vEdgeMidSumY[a] += my;
        vEdgeMidSumZ[a] += mz;
        vEdgeCnt[a]++;
        vEdgeMidSumX[b] += mx;
        vEdgeMidSumY[b] += my;
        vEdgeMidSumZ[b] += mz;
        vEdgeCnt[b]++;
      } else {
        rec.f1 = f;
      }
    }
  }

  // 3. Build new vertex buffer: [updated original verts | face points | edge points]
  const nEdges = edgeList.length;
  const newVerts: Vec3[] = new Array(nVerts + nFaces + nEdges);

  for (let v = 0; v < nVerts; v++) {
    const n = vFaceCnt[v];
    const p = verts[v];
    if (n === 0 || vEdgeCnt[v] !== n) {
      newVerts[v] = [p[0], p[1], p[2]];
      continue;
    }
    const invN = 1 / n;
    const qx = vFaceSumX[v] * invN;
    const qy = vFaceSumY[v] * invN;
    const qz = vFaceSumZ[v] * invN;
    const rx = vEdgeMidSumX[v] * invN;
    const ry = vEdgeMidSumY[v] * invN;
    const rz = vEdgeMidSumZ[v] * invN;
    const w = n - 3;
    newVerts[v] = [
      (qx + 2 * rx + w * p[0]) * invN,
      (qy + 2 * ry + w * p[1]) * invN,
      (qz + 2 * rz + w * p[2]) * invN,
    ];
  }

  const faceBase = nVerts;
  for (let f = 0; f < nFaces; f++) {
    newVerts[faceBase + f] = facePoints[f];
  }

  const edgeBase = nVerts + nFaces;
  for (let e = 0; e < nEdges; e++) {
    const rec = edgeList[e];
    const va = verts[rec.a],
      vb = verts[rec.b];
    if (rec.f1 >= 0) {
      const f0 = facePoints[rec.f0],
        f1 = facePoints[rec.f1];
      newVerts[edgeBase + e] = [
        (va[0] + vb[0] + f0[0] + f1[0]) * 0.25,
        (va[1] + vb[1] + f0[1] + f1[1]) * 0.25,
        (va[2] + vb[2] + f0[2] + f1[2]) * 0.25,
      ];
    } else {
      newVerts[edgeBase + e] = [
        (va[0] + vb[0]) * 0.5,
        (va[1] + vb[1]) * 0.5,
        (va[2] + vb[2]) * 0.5,
      ];
    }
  }

  // 4. Split each quad into 4 child quads preserving CCW orientation & body region
  const newQuads: Quad[] = new Array(nFaces * 4);
  const newRegions: number[] = new Array(nFaces * 4);
  for (let f = 0; f < nFaces; f++) {
    const [v0, v1, v2, v3] = quads[f];
    const fi = faceBase + f;
    const e01 = edgeBase + edges.get(edgeKey(v0, v1))!.idx;
    const e12 = edgeBase + edges.get(edgeKey(v1, v2))!.idx;
    const e23 = edgeBase + edges.get(edgeKey(v2, v3))!.idx;
    const e30 = edgeBase + edges.get(edgeKey(v3, v0))!.idx;
    const reg = regions[f];
    const o = f * 4;
    newQuads[o] = [v0, e01, fi, e30];
    newQuads[o + 1] = [e01, v1, e12, fi];
    newQuads[o + 2] = [fi, e12, v2, e23];
    newQuads[o + 3] = [e30, fi, e23, v3];
    newRegions[o] = reg;
    newRegions[o + 1] = reg;
    newRegions[o + 2] = reg;
    newRegions[o + 3] = reg;
  }

  return { verts: newVerts, quads: newQuads, regions: newRegions };
}

/** Run `levels` iterations of Catmull-Clark Subdivision Surface smoothing. */
export function subdivideQuads(mesh: QuadMesh, levels = 2): QuadMesh {
  let current = mesh;
  for (let i = 0; i < levels; i++) {
    current = catmullClarkStep(current);
  }
  return current;
}

/**
 * Converts a subdivided QuadMesh into a non-indexed THREE.BufferGeometry with
 * continuous area-weighted smooth vertex normals, per-triangle body region IDs,
 * and exact non-overlapping per-control-quad intrinsic UVs (zero UV collisions
 * across all poses, ~0.8 mm texel resolution everywhere for brush size = 1).
 */
export function quadMeshToGeometry(
  mesh: QuadMesh,
  subdivLevels = 2,
): {
  geometry: T.BufferGeometry;
  triRegions: Uint8Array;
} {
  const { verts, quads, regions } = mesh;
  const nVerts = verts.length;
  const nFaces = quads.length;

  // Accumulate area-weighted smooth vertex normals across shared vertices
  const nx = new Float64Array(nVerts);
  const ny = new Float64Array(nVerts);
  const nz = new Float64Array(nVerts);

  for (let f = 0; f < nFaces; f++) {
    const [a, b, c, d] = quads[f];
    const va = verts[a],
      vb = verts[b],
      vc = verts[c],
      vd = verts[d];
    // Newell / diagonal cross normal for quad (exact area-weighted normal even if slightly non-planar)
    const d1x = vc[0] - va[0],
      d1y = vc[1] - va[1],
      d1z = vc[2] - va[2];
    const d2x = vd[0] - vb[0],
      d2y = vd[1] - vb[1],
      d2z = vd[2] - vb[2];
    const fx = d1y * d2z - d1z * d2y;
    const fy = d1z * d2x - d1x * d2z;
    const fz = d1x * d2y - d1y * d2x;
    nx[a] += fx;
    ny[a] += fy;
    nz[a] += fz;
    nx[b] += fx;
    ny[b] += fy;
    nz[b] += fz;
    nx[c] += fx;
    ny[c] += fy;
    nz[c] += fz;
    nx[d] += fx;
    ny[d] += fy;
    nz[d] += fz;
  }

  for (let v = 0; v < nVerts; v++) {
    const len = Math.hypot(nx[v], ny[v], nz[v]) || 1;
    nx[v] /= len;
    ny[v] /= len;
    nz[v] /= len;
  }

  // Assign each base control quad a unique, 100% disjoint tile slot inside its body region band
  const perBase = 1 << (subdivLevels * 2); // 16 child quads per control quad at level 2
  const nBase = Math.max(1, Math.floor(nFaces / perBase));
  const regionCounts = [0, 0, 0, 0, 0, 0];
  const baseTileIdx = new Int32Array(nBase);
  for (let b = 0; b < nBase; b++) {
    const r = regions[b * perBase] ?? 0;
    baseTileIdx[b] = regionCounts[r]++;
  }
  const regionCols = regionCounts.map((c) => Math.max(1, Math.ceil(Math.sqrt(c))));

  // Corner child offsets matching catmullClarkStep's deterministic split order:
  // child 0: (0,0), child 1: (1,0), child 2: (1,1), child 3: (0,1)
  const childOx = [0, 1, 1, 0];
  const childOy = [0, 0, 1, 1];
  const subStep = 1 / (1 << subdivLevels);
  // 1.6-texel margin inside each 384px region band prevents linear-filter bleed between adjacent tiles
  const pad = 1.6 / 384;

  // Emit 2 triangles per quad (6 vertices per quad)
  const positions = new Float32Array(nFaces * 18);
  const normals = new Float32Array(nFaces * 18);
  const uvs = new Float32Array(nFaces * 12);
  const triRegions = new Uint8Array(nFaces * 2);

  let ptr = 0;
  let uvPtr = 0;
  for (let f = 0; f < nFaces; f++) {
    const [a, b, c, d] = quads[f];
    const reg = regions[f];
    triRegions[f * 2] = reg;
    triRegions[f * 2 + 1] = reg;

    const baseId = Math.floor(f / perBase);
    const rem = f - baseId * perBase;
    let lu0 = 0;
    let lv0 = 0;
    let scale = 0.5;
    for (let lvl = subdivLevels - 1; lvl >= 0; lvl--) {
      const shift = lvl * 2;
      const child = (rem >> shift) & 3;
      lu0 += childOx[child] * scale;
      lv0 += childOy[child] * scale;
      scale *= 0.5;
    }
    const lu1 = lu0 + subStep;
    const lv1 = lv0 + subStep;

    const cols = regionCols[reg];
    const tile = baseTileIdx[baseId];
    const col = tile % cols;
    const row = Math.floor(tile / cols);
    const cellSpan = 1 / cols;
    const usable = Math.max(1e-4, cellSpan - 2 * pad);
    const uMin = col * cellSpan + pad;
    const vMin = row * cellSpan + pad;

    const ua = uMin + lu0 * usable;
    const ub = uMin + lu1 * usable;
    const va = (reg + vMin + lv0 * usable) / 6;
    const vb = (reg + vMin + lv1 * usable) / 6;

    // Quad vertices [a, b, c, d] -> tris [a, b, c] and [a, c, d]
    const idx = [a, b, c, a, c, d];
    const triU = [ua, ub, ub, ua, ub, ua];
    const triV = [va, va, vb, va, vb, vb];
    for (let k = 0; k < 6; k++) {
      const vi = idx[k];
      const p = verts[vi];
      positions[ptr] = p[0];
      positions[ptr + 1] = p[1];
      positions[ptr + 2] = p[2];
      normals[ptr] = nx[vi];
      normals[ptr + 1] = ny[vi];
      normals[ptr + 2] = nz[vi];
      ptr += 3;
      uvs[uvPtr] = triU[k];
      uvs[uvPtr + 1] = triV[k];
      uvPtr += 2;
    }
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  return { geometry, triRegions };
}
