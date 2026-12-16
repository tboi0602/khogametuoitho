// node scripts/mist-herd/build.mjs D:/appDev/blender/blender.exe
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { animations, scale, skeleton, skin } from "./rig.mjs";

// The pinned Three type package already ships this build-time dependency.
const require = createRequire(import.meta.url);
const { MeshoptSimplifier: opt } = createRequire(
  require.resolve("@types/three/package.json"),
)("meshoptimizer");
await opt.ready;
opt.useExperimentalFeatures = true;
const raw = resolve(".next/cache/fawn/raw.glb");
mkdirSync(resolve(".next/cache/fawn"), { recursive: true });
if (process.argv[2] !== "--cached")
  execFileSync(process.argv[2] || "blender", [
    "-b",
    "--disable-autoexec",
    "design/blender-deer/fawn.blend",
    "--python-exit-code",
    "1",
    "-P",
    "scripts/mist-herd/extract.py",
    "--",
    raw,
  ]);
const source = await new GLTFLoader().parseAsync(readFileSync(raw).buffer, "");
source.scene.updateMatrixWorld(true);
const budget = {
  Fawn: [3900, 850],
  Brush: [620, 128],
  Cheeks_and_muzzle: [1750, 330],
  Curved_eye: [640, 86],
  Folded_ear: [460, 86],
  Velvet_antler: [660, 120],
  Cloven_hoof: [94, 20],
  Ruff: [122, 14],
  Throat: [110, 14],
  Fringe: [124, 20],
  Upper_eyelid: [90, 0],
  Smile: [58, 0],
  Nose: [156, 30],
  Nostril: [36, 0],
  Brow: [74, 0],
};
function geometry(lod) {
  const p = [],
    c = [],
    ids = [],
    weights = [],
    idx = [],
    normals = [];
  source.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.name.replace(/\d+$/, "");
    const target = budget[name][lod];
    if (!target) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld).rotateY(Math.PI);
    const { position, normal, color } = g.attributes;
    const rgb = new Float32Array(3 * position.count);
    for (let i = 0; i < position.count; i++) {
      const tint = color
        ? new T.Color().fromBufferAttribute(color, i)
        : o.material.color;
      tint.toArray(rgb, i * 3);
    }
    // Weld split UV seams and coincident pole vertices before edge collapse.
    const unique = new Map();
    const input = Uint32Array.from(g.index.array, (j) => {
      const key = [position.getX(j), position.getY(j), position.getZ(j)]
        .map((v) => Math.round(v * 1e5))
        .join(",");
      if (!unique.has(key)) unique.set(key, j);
      return unique.get(key);
    });
    const [indices] = opt.simplifyWithAttributes(
      input,
      position.array,
      3,
      rgb,
      3,
      [0.16, 0.16, 0.16],
      null,
      target * 3,
      1,
      [],
    );
    // Both eye caps in the original Blender scene face inward.
    if (name === "Curved_eye") {
      indices.reverse();
      for (let i = 0; i < normal.count; i++)
        normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
      g.translate(0, 0, lod ? -0.022 : -0.006);
    }
    if (name === "Brow") g.translate(0, 0, -0.011);
    const remap = new Map();
    for (const j of indices) {
      if (!remap.has(j)) {
        remap.set(j, p.length / 3);
        const x = position.getX(j),
          y = position.getY(j),
          z = position.getZ(j);
        p.push(x * scale, y * scale, z * scale);
        normals.push(normal.getX(j), normal.getY(j), normal.getZ(j));
        for (let k = 0; k < 3; k++)
          c.push(Math.round(255 * Math.min(1, rgb[j * 3 + k])));
        const [a, b, u, v] = skin(
          name,
          o.parent.name === "Head_pivot",
          x,
          y,
          z,
        );
        ids.push(a, b, 0, 0);
        weights.push(u, v, 0, 0);
      }
      idx.push(remap.get(j));
    }
  });
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new T.Uint8BufferAttribute(c, 3, true));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  return g;
}

// GLTFExporter uses FileReader only to turn its binary blobs into ArrayBuffers.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
for (const lod of [0, 1]) {
  const mesh = new T.SkinnedMesh(
    geometry(lod),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }),
  );
  mesh.name = "Fawn";
  const rig = skeleton();
  mesh.add(rig.bones[0]);
  mesh.bind(rig);
  const data = await new GLTFExporter().parseAsync(mesh, {
    binary: true,
    animations: lod ? [] : animations(),
  });
  const path = "public/games/mist-herd/fawn" + (lod ? "-far" : "") + ".glb";
  console.log(
    path,
    mesh.geometry.index.count / 3,
    "triangles",
    data.byteLength,
    "bytes",
  );
  writeFileSync(path, new Uint8Array(data));
}
if (process.argv[2] !== "--cached") unlinkSync(raw);
