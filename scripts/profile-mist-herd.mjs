// CPU and geometry only. No WebGL context or application state.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as T from "three";
import ts from "typescript";

if (!global.gc)
  throw new Error("Run with node --expose-gc scripts/profile-mist-herd.mjs");
const base = new URL("../src/games/mist-herd/", import.meta.url);
const hook = registerHooks({
  resolve(path, context, next) {
    if (
      context.parentURL?.startsWith(base.href) &&
      path.startsWith(".") &&
      !path.endsWith(".ts")
    )
      path += ".ts";
    return next(path, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts"))
      return next(url, context);
    const source = ts.transpileModule(
      readFileSync(fileURLToPath(url), "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText;
    return { format: "module", source, shortCircuit: true };
  },
});
const load = (path) =>
  import(new URL("client/rendering/" + path + ".ts", base));
const { grove } = await load("arena/grove"),
  { valley } = await load("arena/valley"),
  { deer } = await load("characters/deer/body"),
  { viewVolume } = await load("arena/chunks"),
  { instancedHerd } = await load("characters/deer/herd");
hook.deregister();
function measure(root) {
  let n = 0,
    c = 0;
  root.traverseVisible((o) => {
    if (o.isMesh) {
      const count = o.isInstancedMesh
        ? o.count
        : o.geometry.isInstancedBufferGeometry
          ? o.geometry.instanceCount
          : 1;
      if (count) {
        n +=
          ((o.geometry.index ?? o.geometry.attributes.position).count / 3) *
          count;
        c++;
      }
    }
  });
  return [Math.round(n), c];
}
console.log("deer", measure(deer().root));
const maps = ["oak", "snow", "bloom", "glow", "canyon", "cove", "mangrove"];
for (const map of maps) {
  const scene = grove(map, { value: 0 }),
    terrain = valley(map),
    view = viewVolume(),
    cam = new T.PerspectiveCamera(65, 16 / 9, 0.04, 150);
  cam.position.set(0, 1.53, 10);
  console.log(map, "terrain", measure(terrain.group));
  for (const tier of ["low", "medium", "high"]) {
    let max = [0, 0],
      total = 0;
    for (let i = 0; i < 16; i++) {
      cam.rotation.y = (i * Math.PI) / 8;
      view.update(cam);
      scene.update(cam, view, tier, 65, Array(27).fill(true));
      const m = measure(scene.group);
      total += m[0];
      max = [Math.max(max[0], m[0]), Math.max(max[1], m[1])];
    }
    console.log(tier, Math.round(total / 16), max);
  }
}
const camera = new T.PerspectiveCamera(65, 16 / 9, 0.04, 150),
  view = viewVolume(),
  food = Array(27).fill(true),
  p = {
    moving: true,
    alive: true,
    boost: 0,
    calling: false,
    eating: false,
    running: true,
    jump: 0,
  };
function run(frames, map) {
  const scene = grove(map, { value: 0 }),
    herd = instancedHerd(),
    val = valley(map);
  let geo = new Set(),
    mat = new Set();
  const roots = [scene.group, herd.group, val.group];
  const count = () =>
    roots.forEach((root) =>
      root.traverse((o) => {
        if (o.isMesh) {
          geo.add(o.geometry);
          mat.add(o.material);
        }
      }),
    );
  count();
  const sizes = new Float32Array(frames);
  const start = geo.size,
    programs = mat.size,
    heap = [];
  for (let i = 0; i < frames; i++) {
    const t = i / 60;
    const t0 = performance.now();
    camera.position.set(24 * Math.sin(t * 0.42), 1.56, 26 * Math.cos(t * 0.46));
    camera.rotation.y = t * 0.8;
    view.update(camera);
    const tier = ["low", "medium", "high"][Math.floor(t / 30) % 3];
    scene.update(camera, view, tier, 65, food);
    val.animate(t);
    for (let k = 0; k < 109; k++) {
      const m = herd.models[k],
        pos = m.root.position;
      pos.x = 30 * Math.sin(k * 2.17 + t * 0.34);
      pos.z = 29 * Math.cos(k * 4.25 + t * 0.83);
      m.root.visible = view.seen(pos.x, 1.6, pos.z, 2.7);
      if (m.root.visible) m.animate(t + k, p);
    }
    herd.flush(camera, view, 65, tier === "low");
    sizes[i] = performance.now() - t0;
    if (frames > 1 && i % 9000 === 0) {
      global.gc();
      heap.push((process.memoryUsage().heapUsed / 1048576).toFixed(2));
    }
  }
  count();
  if (geo.size !== start || mat.size !== programs)
    throw Error("buffers changed");
  for (const root of roots)
    root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
  for (const g of geo) g.dispose();
  for (const m of mat) m.dispose();
  if (frames > 1) {
    sizes.sort();
    console.log({
      frames,
      heap,
      geo: start,
      mat: programs,
      p95: sizes[Math.floor(0.95 * frames)],
      p99: sizes[Math.floor(0.99 * frames)],
    });
  }
}
run(54000, "bloom");
let heap = [];
for (let i = 0; i < 20; i++) {
  run(1, maps[i % maps.length]);
  global.gc();
  if (i % 4 === 3)
    heap.push((process.memoryUsage().heapUsed / 1048576).toFixed(2));
}
console.log("cycles heap", heap);
