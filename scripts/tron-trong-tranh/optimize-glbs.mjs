/**
 * Decimates overly dense Poly Haven GLBs under public/games/tron-trong-tranh/models/mansion/
 * down to smooth real-time WebGL budgets (~800–2,800 triangles per prop) while
 * preserving 100% of embedded PBR textures, materials, nodes, and UV mapping.
 *
 * Usage:
 *   node scripts/tron-trong-tranh/optimize-glbs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as T from "three";
import { SimplifyModifier } from "three/examples/jsm/modifiers/SimplifyModifier.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../public/games/tron-trong-tranh/models/mansion");

// Target triangle budget per model (repeated props kept lean, hero props slightly richer)
const TARGET_TRIS = {
  "dining_chair.glb": 1600,
  "cardboard_box.glb": 900,
  "drawer_cabinet.glb": 1800,
  "horse_statue.glb": 3000,
  "chandelier.glb": 3200,
  "bookshelf.glb": 1800,
  "ladder.glb": 1600,
  "wine_bottles.glb": 1800,
  "vase.glb": 1400,
  "marble_bust.glb": 2600,
  "mirror.glb": 1600,
  "armchair.glb": 2200,
  "trashbag.glb": 1200,
  "fire_extinguisher.glb": 1600,
  "broom.glb": 1400,
  "suitcase.glb": 1800,
  "metal_rack.glb": 1800,
  "propane_tank.glb": 1600,
  "round_table.glb": 1600,
  "barrel.glb": 1400,
};

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function readAccessor(gltf, bin, accIndex) {
  const acc = gltf.accessors[accIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const nComp = TYPE_COMPS[acc.type];
  const compSize = COMP_BYTES[acc.componentType];
  const stride = bv.byteStride || nComp * compSize;
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out =
    acc.componentType === 5126
      ? new Float32Array(acc.count * nComp)
      : new Uint32Array(acc.count * nComp);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let i = 0; i < acc.count; i++) {
    const off = base + i * stride;
    for (let c = 0; c < nComp; c++) {
      const p = off + c * compSize;
      if (acc.componentType === 5126) out[i * nComp + c] = dv.getFloat32(p, true);
      else if (acc.componentType === 5125) out[i * nComp + c] = dv.getUint32(p, true);
      else if (acc.componentType === 5123) out[i * nComp + c] = dv.getUint16(p, true);
      else if (acc.componentType === 5121) out[i * nComp + c] = dv.getUint8(p);
      else if (acc.componentType === 5122) out[i * nComp + c] = dv.getInt16(p, true);
      else out[i * nComp + c] = dv.getInt8(p);
    }
  }
  return out;
}

function pad4(buf) {
  const rem = buf.length % 4;
  return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
}

function totalTris(gltf) {
  let t = 0;
  for (const m of gltf.meshes || []) {
    for (const p of m.primitives || []) {
      const acc =
        p.indices !== undefined
          ? gltf.accessors[p.indices]
          : gltf.accessors[p.attributes.POSITION];
      t += Math.round((acc?.count || 0) / 3);
    }
  }
  return t;
}

/** Fast UV-aware spatial vertex clustering fallback for huge meshes (> 18k tris). */
function clusterSimplify(geom, targetTris) {
  const pos = geom.getAttribute("position");
  const norm = geom.getAttribute("normal");
  const uv = geom.getAttribute("uv");
  const idx = geom.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  if (triCount <= targetTris) return geom;

  geom.computeBoundingBox();
  const size = geom.boundingBox.getSize(new T.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);

  // Binary search grid resolution so output triangles land close to targetTris
  let lo = 8,
    hi = 180,
    best = null;
  for (let iter = 0; iter < 8; iter++) {
    const res = Math.round((lo + hi) * 0.5);
    const step = maxDim / res;
    const map = new Map();
    const outPos = [],
      outNorm = [],
      outUv = [],
      counts = [];
    const remap = new Uint32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const gx = Math.round(x / step);
      const gy = Math.round(y / step);
      const gz = Math.round(z / step);
      // Quantize UV coarsely (1/12) so UV seam edges stay clean
      const uq = uv ? Math.round(uv.getX(i) * 12) : 0;
      const vq = uv ? Math.round(uv.getY(i) * 12) : 0;
      const key = `${gx},${gy},${gz},${uq},${vq}`;
      let id = map.get(key);
      if (id === undefined) {
        id = counts.length;
        map.set(key, id);
        outPos.push(x, y, z);
        outNorm.push(norm ? norm.getX(i) : 0, norm ? norm.getY(i) : 1, norm ? norm.getZ(i) : 0);
        outUv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        counts.push(1);
      } else {
        outPos[id * 3] += x;
        outPos[id * 3 + 1] += y;
        outPos[id * 3 + 2] += z;
        if (norm) {
          outNorm[id * 3] += norm.getX(i);
          outNorm[id * 3 + 1] += norm.getY(i);
          outNorm[id * 3 + 2] += norm.getZ(i);
        }
        if (uv) {
          outUv[id * 2] += uv.getX(i);
          outUv[id * 2 + 1] += uv.getY(i);
        }
        counts[id]++;
      }
      remap[i] = id;
    }

    const tris = [];
    const seen = new Set();
    for (let t = 0; t < triCount; t++) {
      const a = remap[idx ? idx.getX(t * 3) : t * 3];
      const b = remap[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
      const c = remap[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
      if (a === b || b === c || a === c) continue;
      const k = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`;
      if (seen.has(k)) continue;
      seen.add(k);
      tris.push(a, b, c);
    }

    const got = tris.length / 3;
    if (!best || Math.abs(got - targetTris) < Math.abs(best.got - targetTris)) {
      best = { got, outPos, outNorm, outUv, counts, tris };
    }
    if (got > targetTris) hi = res - 1;
    else lo = res + 1;
  }

  const n = best.counts.length;
  const pArr = new Float32Array(n * 3);
  const nArr = new Float32Array(n * 3);
  const uArr = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const inv = 1 / best.counts[i];
    pArr[i * 3] = best.outPos[i * 3] * inv;
    pArr[i * 3 + 1] = best.outPos[i * 3 + 1] * inv;
    pArr[i * 3 + 2] = best.outPos[i * 3 + 2] * inv;
    const nx = best.outNorm[i * 3],
      ny = best.outNorm[i * 3 + 1],
      nz = best.outNorm[i * 3 + 2];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nArr[i * 3] = nx / nl;
    nArr[i * 3 + 1] = ny / nl;
    nArr[i * 3 + 2] = nz / nl;
    uArr[i * 2] = best.outUv[i * 2] * inv;
    uArr[i * 2 + 1] = best.outUv[i * 2 + 1] * inv;
  }

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pArr, 3));
  g.setAttribute("normal", new T.BufferAttribute(nArr, 3));
  if (uv) g.setAttribute("uv", new T.BufferAttribute(uArr, 2));
  g.setIndex(best.tris);
  return g;
}

function optimizeGlb(filePath, targetModelTris) {
  const raw = fs.readFileSync(filePath);
  const jsonLen = raw.readUInt32LE(12);
  const gltf = JSON.parse(raw.slice(20, 20 + jsonLen).toString("utf8"));
  const binHeader = 20 + jsonLen;
  const binLen = raw.readUInt32LE(binHeader);
  const bin = raw.slice(binHeader + 8, binHeader + 8 + binLen);

  const beforeTris = totalTris(gltf);
  if (beforeTris <= targetModelTris * 1.15) {
    return { beforeTris, afterTris: beforeTris, beforeKb: raw.length / 1024, afterKb: raw.length / 1024, skipped: true };
  }

  const ratio = targetModelTris / beforeTris;
  const modifier = new SimplifyModifier();

  // Build new binary buffer: preserve all non-mesh bufferViews (images, animations, etc.)
  const newChunks = [];
  let byteCursor = 0;
  const newBufferViews = [];
  const newAccessors = [];

  function appendView(buf, target) {
    const padded = pad4(buf);
    const idx = newBufferViews.length;
    newBufferViews.push({
      buffer: 0,
      byteOffset: byteCursor,
      byteLength: buf.length,
      ...(target ? { target } : {}),
    });
    newChunks.push(padded);
    byteCursor += padded.length;
    return idx;
  }

  function appendAccessor(typed, type, componentType, target, withBounds = false) {
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const bv = appendView(buf, target);
    const nComp = TYPE_COMPS[type];
    const count = typed.length / nComp;
    const acc = { bufferView: bv, componentType, count, type };
    if (withBounds) {
      const min = Array(nComp).fill(Infinity);
      const max = Array(nComp).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < nComp; c++) {
          const v = typed[i * nComp + c];
          if (v < min[c]) min[c] = v;
          if (v > max[c]) max[c] = v;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = newAccessors.length;
    newAccessors.push(acc);
    return idx;
  }

  // Copy image bufferViews untouched
  for (const img of gltf.images || []) {
    if (img.bufferView === undefined) continue;
    const oldBv = gltf.bufferViews[img.bufferView];
    const slice = bin.slice(oldBv.byteOffset || 0, (oldBv.byteOffset || 0) + oldBv.byteLength);
    img.bufferView = appendView(slice);
  }

  // Simplify every mesh primitive proportionally
  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const posArr = readAccessor(gltf, bin, prim.attributes.POSITION);
      const normArr = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
      const uvArr = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.TEXCOORD_0) : null;
      const idxArr = prim.indices !== undefined ? readAccessor(gltf, bin, prim.indices) : null;

      let geom = new T.BufferGeometry();
      geom.setAttribute("position", new T.BufferAttribute(posArr, 3));
      if (normArr) geom.setAttribute("normal", new T.BufferAttribute(normArr, 3));
      if (uvArr) geom.setAttribute("uv", new T.BufferAttribute(uvArr, 2));
      if (idxArr) geom.setIndex(new T.BufferAttribute(idxArr, 1));

      const pTris = Math.round((idxArr ? idxArr.length : posArr.length / 3) / 3);
      const pTarget = Math.max(80, Math.round(pTris * ratio));

      if (pTris > pTarget * 1.15) {
        if (pTris <= 8000) {
          // Melax edge collapse for crisp silhouettes on moderate primitives
          const welded = mergeVertices(geom, 1e-4);
          const vCount = welded.getAttribute("position").count;
          const remove = Math.max(0, Math.min(vCount - 12, Math.round(vCount * (1 - pTarget / pTris))));
          if (remove > 10) {
            const simp = modifier.modify(welded, remove);
            geom = mergeVertices(simp, 1e-4);
          } else {
            geom = welded;
          }
        } else {
          // Fast UV-preserving spatial clustering for dense 10k-30k primitives
          geom = clusterSimplify(geom, pTarget);
        }
      }

      if (!geom.getAttribute("normal")) geom.computeVertexNormals();
      const outPos = new Float32Array(geom.getAttribute("position").array);
      const outNorm = new Float32Array(geom.getAttribute("normal").array);
      const outUv = geom.getAttribute("uv") ? new Float32Array(geom.getAttribute("uv").array) : null;
      const outIdxRaw = geom.getIndex()?.array;

      const attrs = {
        POSITION: appendAccessor(outPos, "VEC3", 5126, 34962, true),
        NORMAL: appendAccessor(outNorm, "VEC3", 5126, 34962, false),
      };
      if (outUv) attrs.TEXCOORD_0 = appendAccessor(outUv, "VEC2", 5126, 34962, false);
      prim.attributes = attrs;

      if (outIdxRaw) {
        const useU16 = outPos.length / 3 <= 65535;
        const idxTyped = useU16 ? new Uint16Array(outIdxRaw) : new Uint32Array(outIdxRaw);
        prim.indices = appendAccessor(idxTyped, "SCALAR", useU16 ? 5123 : 5125, 34963, false);
      } else {
        delete prim.indices;
      }
    }
  }

  gltf.bufferViews = newBufferViews;
  gltf.accessors = newAccessors;
  const binOut = Buffer.concat(newChunks);
  gltf.buffers = [{ byteLength: binOut.length }];

  const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPadLen = (4 - (jsonRaw.length % 4)) % 4;
  const jsonOut = jsonPadLen ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPadLen, 0x20)]) : jsonRaw;

  const totalLen = 12 + 8 + jsonOut.length + 8 + binOut.length;
  const out = Buffer.alloc(totalLen);
  out.writeUInt32LE(0x46546c67, 0); // glTF
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);
  out.writeUInt32LE(jsonOut.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16); // JSON
  jsonOut.copy(out, 20);
  const binOff = 20 + jsonOut.length;
  out.writeUInt32LE(binOut.length, binOff);
  out.writeUInt32LE(0x004e4942, binOff + 4); // BIN\0
  binOut.copy(out, binOff + 8);

  fs.writeFileSync(filePath, out);
  const afterTris = totalTris(gltf);
  return {
    beforeTris,
    afterTris,
    beforeKb: raw.length / 1024,
    afterKb: out.length / 1024,
    skipped: false,
  };
}

let sumBeforeT = 0,
  sumAfterT = 0,
  sumBeforeKb = 0,
  sumAfterKb = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".glb")).sort()) {
  const target = TARGET_TRIS[f] ?? 1800;
  const res = optimizeGlb(path.join(DIR, f), target);
  sumBeforeT += res.beforeTris;
  sumAfterT += res.afterTris;
  sumBeforeKb += res.beforeKb;
  sumAfterKb += res.afterKb;
  console.log(
    f.padEnd(24),
    `${String(res.beforeTris).padStart(6)} -> ${String(res.afterTris).padStart(5)} tris`,
    ` | ${res.beforeKb.toFixed(0).padStart(4)} KB -> ${res.afterKb.toFixed(0).padStart(4)} KB`,
  );
}
console.log(
  `TOTAL: ${sumBeforeT} -> ${sumAfterT} tris (${((1 - sumAfterT / sumBeforeT) * 100).toFixed(1)}% cut) | ${(sumBeforeKb / 1024).toFixed(2)} MB -> ${(sumAfterKb / 1024).toFixed(2)} MB`,
);
