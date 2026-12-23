/**
 * Renders public/games/tron-trong-tranh/poses.webp (960x640, 6 cols x 4 rows)
 * AND optional 8-pose figurine preview directly by z-buffer rasterizing the EXACT
 * Three.js BufferGeometry returned by sculpt() in paper-doll/surface.ts!
 *
 * Usage:
 *   node scripts/tron-trong-tranh/render-poses.mjs
 *   node scripts/tron-trong-tranh/render-poses.mjs --showcase <outPath>
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as T from "three";
import sharp from "sharp";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT = path.join(ROOT, "public/games/tron-trong-tranh/poses.webp");

const COLS = 6;
const ROWS = 4;
const CELL = 160;

const ANGLES = {
  1: [0.06, 0.22], // Nằm chống đầu
  2: [1.32, 0.14], // Uốn cầu
  3: [0.16, 0.1], // Giơ tay chữ U
  4: [0.16, 0.1], // Đứng nghiêng
  5: [0.68, 0.44], // Nằm ngửa
  6: [0.18, 0.1], // Đứng nghiêm
  7: [0.85, 0.22], // Cuộn tròn
  8: [0.72, 0.44], // Nằm sấp
  9: [0.16, 0.1], // Dang tay T-Pose
  10: [0.18, 0.1], // Trồng cây chuối
  11: [0.78, 0.18], // Quỳ gối
  12: [0.12, 0.1], // Ngôi sao chữ X
  13: [0.45, 0.58], // Nằm dang tay
  14: [-0.82, 0.16], // Ngồi ngả lưng
  15: [0.82, 0.22], // Ôm gối co tròn
  16: [0.92, 0.16], // Gập chữ L
  17: [0.14, 0.1], // Ôm đầu / Cột thẳng ép tay
  18: [0.18, 0.1], // Chống nạnh
  19: [0.18, 0.1], // Vẫy một tay
  20: [-1.32, 0.16], // Lạy sát sàn
  21: [0.95, 0.22], // Plank thấp
  22: [0.18, 0.3], // Nằm nghiêng
  23: [0.35, 0.22], // Ngồi khoanh chân
  24: [0.18, 0.1], // Đứng một chân
};

function transpile(relPath) {
  const src = fs
    .readFileSync(path.join(ROOT, relPath), "utf8")
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];?/gm, "")
    .replace(/\bexport\s+/g, "");
  return ts.transpileModule(src, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
}

function loadCharacterPipeline() {
  const dollCode = transpile("src/games/tron-trong-tranh/logic/doll.ts");
  const doll = new Function(
    "world",
    "overlap",
    `${dollCode}\nreturn { poses, localBones, distance, surface };`,
  )(() => ({ nearby: () => [] }), () => false);

  const ccCode = transpile(
    "src/games/tron-trong-tranh/client/rendering/characters/paper-doll/catmull-clark.ts",
  );
  const ccMod = new Function(
    "T",
    `${ccCode}\nreturn { subdivideQuads, quadMeshToGeometry };`,
  )(T);

  const cageCode = transpile(
    "src/games/tron-trong-tranh/client/rendering/characters/paper-doll/figurine-cage.ts",
  );
  const cageMod = new Function(
    "T",
    `${cageCode}\nreturn { buildFigurineCage };`,
  )(T);

  const surfCode = transpile(
    "src/games/tron-trong-tranh/client/rendering/characters/paper-doll/surface.ts",
  );
  const surfMod = new Function(
    "T",
    "releaseSurface",
    "attachStride",
    "runningRig",
    "buildFigurineCage",
    "quadMeshToGeometry",
    "subdivideQuads",
    "localBones",
    "surface",
    `${surfCode}\nreturn { sculpt };`,
  )(
    T,
    () => {},
    () => {},
    () => doll.localBones(0),
    cageMod.buildFigurineCage,
    ccMod.quadMeshToGeometry,
    ccMod.subdivideQuads,
    doll.localBones,
    doll.surface,
  );

  return { doll, sculpt: surfMod.sculpt };
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/** Exact orthographic 2x supersampled z-buffer rasterizer of a Three.js BufferGeometry. */
function rasterizeGeometry(geom, cellSize, yaw, pitch, bgRgb = null, fixedSpan = null) {
  const SS = 2;
  const S = cellSize * SS;
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const occ = geom.attributes.occlusion;

  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cy = (bb.min.y + bb.max.y) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;

  const cyaw = Math.cos(yaw),
    syaw = Math.sin(yaw);
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const eyeDir = [syaw * cp, sp, cyaw * cp];
  const fwd = [-eyeDir[0], -eyeDir[1], -eyeDir[2]];
  const right = norm3(cyaw, 0, -syaw);
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];

  let span = fixedSpan;
  if (!span) {
    let halfU = 0.01,
      halfV = 0.01;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i) - cx;
      const dy = pos.getY(i) - cy;
      const dz = pos.getZ(i) - cz;
      halfU = Math.max(halfU, Math.abs(dx * right[0] + dy * right[1] + dz * right[2]));
      halfV = Math.max(halfV, Math.abs(dx * up[0] + dy * up[1] + dz * up[2]));
    }
    span = Math.max(halfU, halfV) * 1.15;
  }

  const key = norm3(
    right[0] * 0.42 + up[0] * 0.72 + eyeDir[0] * 0.65,
    right[1] * 0.42 + up[1] * 0.72 + eyeDir[1] * 0.65,
    right[2] * 0.42 + up[2] * 0.72 + eyeDir[2] * 0.65,
  );
  const fill = norm3(
    -right[0] * 0.68 + up[0] * 0.25 + eyeDir[0] * 0.48,
    -right[1] * 0.68 + up[1] * 0.25 + eyeDir[1] * 0.48,
    -right[2] * 0.68 + up[2] * 0.25 + eyeDir[2] * 0.48,
  );

  const zbuf = new Float32Array(S * S).fill(-Infinity);
  const fbuf = new Uint8ClampedArray(S * S * 4);
  if (bgRgb) {
    for (let i = 0; i < S * S; i++) {
      fbuf[i * 4] = bgRgb[0];
      fbuf[i * 4 + 1] = bgRgb[1];
      fbuf[i * 4 + 2] = bgRgb[2];
      fbuf[i * 4 + 3] = 255;
    }
  }

  const sx = new Float32Array(3),
    sy = new Float32Array(3),
    sz = new Float32Array(3);
  const nx = new Float32Array(3),
    ny = new Float32Array(3),
    nz = new Float32Array(3);
  const oc = new Float32Array(3);

  const halfS = S * 0.5;
  const invSpan = halfS / span;

  for (let t = 0; t < pos.count; t += 3) {
    for (let k = 0; k < 3; k++) {
      const idx = t + k;
      const dx = pos.getX(idx) - cx;
      const dy = pos.getY(idx) - cy;
      const dz = pos.getZ(idx) - cz;
      const u = dx * right[0] + dy * right[1] + dz * right[2];
      const v = dx * up[0] + dy * up[1] + dz * up[2];
      const z = dx * eyeDir[0] + dy * eyeDir[1] + dz * eyeDir[2];
      sx[k] = halfS + u * invSpan;
      sy[k] = halfS - v * invSpan;
      sz[k] = z;
      nx[k] = norm.getX(idx);
      ny[k] = norm.getY(idx);
      nz[k] = norm.getZ(idx);
      oc[k] = occ ? occ.getX(idx) : 1;
    }
    const area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sy[1] - sy[0]) * (sx[2] - sx[0]);
    if (area >= -1e-6) continue; // backface cull (Y-down screen space: front CCW triangles have negative area)
    const invA = 1 / area;

    const minX = Math.max(0, Math.floor(Math.min(sx[0], sx[1], sx[2])));
    const maxX = Math.min(S - 1, Math.ceil(Math.max(sx[0], sx[1], sx[2])));
    const minY = Math.max(0, Math.floor(Math.min(sy[0], sy[1], sy[2])));
    const maxY = Math.min(S - 1, Math.ceil(Math.max(sy[0], sy[1], sy[2])));

    for (let py = minY; py <= maxY; py++) {
      const pyc = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const pxc = px + 0.5;
        const w0 = ((sx[1] - pxc) * (sy[2] - pyc) - (sy[1] - pyc) * (sx[2] - pxc)) * invA;
        if (w0 < -1e-4) continue;
        const w1 = ((sx[2] - pxc) * (sy[0] - pyc) - (sy[2] - pyc) * (sx[0] - pxc)) * invA;
        if (w1 < -1e-4) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -1e-4) continue;

        const z = w0 * sz[0] + w1 * sz[1] + w2 * sz[2];
        const pix = py * S + px;
        if (z <= zbuf[pix]) continue;
        zbuf[pix] = z;

        let Nx = w0 * nx[0] + w1 * nx[1] + w2 * nx[2];
        let Ny = w0 * ny[0] + w1 * ny[1] + w2 * ny[2];
        let Nz = w0 * nz[0] + w1 * nz[1] + w2 * nz[2];
        const nl = Math.hypot(Nx, Ny, Nz) || 1;
        Nx /= nl;
        Ny /= nl;
        Nz /= nl;
        const ao = w0 * oc[0] + w1 * oc[1] + w2 * oc[2];

        const ndl = Math.max(0, Nx * key[0] + Ny * key[1] + Nz * key[2]);
        const ndf = Math.max(0, Nx * fill[0] + Ny * fill[1] + Nz * fill[2]);
        const ndv = Math.max(0, Nx * eyeDir[0] + Ny * eyeDir[1] + Nz * eyeDir[2]);
        const rim = Math.pow(1 - ndv, 2.5) * 0.16;

        // Warm bisque white porcelain clay shading
        const lit = (0.42 + 0.52 * ndl + 0.15 * ndf + rim) * ao;
        const r = Math.min(255, Math.round(Math.pow(Math.min(1, lit * 1.01), 1 / 1.12) * 252));
        const g = Math.min(255, Math.round(Math.pow(Math.min(1, lit * 1.0), 1 / 1.12) * 250));
        const b = Math.min(255, Math.round(Math.pow(Math.min(1, lit * 0.985), 1 / 1.12) * 246));
        fbuf[pix * 4] = r;
        fbuf[pix * 4 + 1] = g;
        fbuf[pix * 4 + 2] = b;
        fbuf[pix * 4 + 3] = 255;
      }
    }
  }

  // Downsample 2x2 box filter for crisp anti-aliasing
  const out = Buffer.alloc(cellSize * cellSize * 4);
  for (let y = 0; y < cellSize; y++) {
    for (let x = 0; x < cellSize; x++) {
      let sr = 0,
        sg = 0,
        sb = 0,
        sa = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((y * 2 + dy) * S + (x * 2 + dx)) * 4;
          const a = fbuf[i + 3];
          sa += a;
          sr += fbuf[i] * a;
          sg += fbuf[i + 1] * a;
          sb += fbuf[i + 2] * a;
        }
      }
      const di = (y * cellSize + x) * 4;
      if (sa > 0) {
        out[di] = Math.round(sr / sa);
        out[di + 1] = Math.round(sg / sa);
        out[di + 2] = Math.round(sb / sa);
        out[di + 3] = Math.round(sa / 4);
      }
    }
  }
  return out;
}

async function main() {
  const { doll, sculpt } = loadCharacterPipeline();
  const showcaseIdx = process.argv.indexOf("--showcase");
  if (showcaseIdx >= 0) {
    const outPath = process.argv[showcaseIdx + 1];
    // Render the exact 8 official figurines from the reference photo using real Three.js meshes!
    const items = [
      [3, 0.0, 0.08],
      [17, 0.0, 0.08],
      [12, 0.0, 0.08],
      [2, 1.35, 0.1],
      [0, 0.0, 0.06],
      [20, -1.35, 0.14],
      [1, 0.0, 0.14],
      [14, -0.82, 0.14],
    ];
    const C = 240,
      W = C * 4,
      H = C * 2;
    const sheet = Buffer.alloc(W * H * 4);
    for (let idx = 0; idx < items.length; idx++) {
      const [pose, yaw, pitch] = items[idx];
      const g = sculpt(pose);
      const cell = rasterizeGeometry(g, C, yaw, pitch, [18, 20, 28], 0.62);
      g.dispose();
      const col = idx % 4,
        row = Math.floor(idx / 4);
      for (let y = 0; y < C; y++) {
        cell.copy(sheet, (row * C + y) * W * 4 + col * C * 4, y * C * 4, (y + 1) * C * 4);
      }
    }
    await sharp(sheet, { raw: { width: W, height: H, channels: 4 } })
      .webp({ quality: 92 })
      .toFile(outPath);
    console.log(`Wrote 8-pose Three.js mesh showcase to ${outPath}`);
    return;
  }

  const W = COLS * CELL;
  const H = ROWS * CELL;
  const sheet = Buffer.alloc(W * H * 4);
  const total = Math.min(COLS * ROWS, doll.poses.length - 1);
  console.log(`Rasterizing ${total} Three.js porcelain figurine poses into ${W}x${H}...`);
  for (let i = 1; i <= total; i++) {
    const col = (i - 1) % COLS;
    const row = Math.floor((i - 1) / COLS);
    const [yaw, pitch] = ANGLES[i] ?? [0.18, 0.12];
    const g = sculpt(i);
    const cell = rasterizeGeometry(g, CELL, yaw, pitch, null, null);
    g.dispose();
    for (let y = 0; y < CELL; y++) {
      cell.copy(sheet, (row * CELL + y) * W * 4 + col * CELL * 4, y * CELL * 4, (y + 1) * CELL * 4);
    }
  }
  await sharp(sheet, { raw: { width: W, height: H, channels: 4 } })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(OUT);
  const stat = await sharp(OUT).metadata();
  console.log(`Wrote ${OUT} (${stat.width}x${stat.height})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
