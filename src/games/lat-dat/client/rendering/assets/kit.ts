import * as T from "three";
import { castInstancedShadow } from "../shadow-materials";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Names of the scenery pieces in `kit.glb`, built by `scripts/lat-dat/blender/kit.py`.
 * Origins: scenery stands on y=0 (bottom centre); `cliff_*` and `far_cliff_*` hang from their
 * flat top at y=0; the moving pieces (crate, weight, door) are centred like their physics body.
 */
export const KIT_PIECES = [
  "gate_pier", "gate_lintel", "post", "beam", "crate", "weight", "door",
  "cliff_0", "cliff_1", "cliff_2", "cliff_3", "boulder_0", "boulder_1", "pebble", "standing_stone",
  "tree_0", "tree_1", "pine_0", "bush_0", "tuft",
  "fence", "barrel", "sack", "sign", "watchtower", "ruin_wall",
  "far_tower", "far_round_tower", "far_keep", "far_wall", "far_house", "far_cliff_0", "far_cliff_1",
] as const;

export type KitPiece = (typeof KIT_PIECES)[number];

/**
 * Vertex-coloured (baked AO included) geometries by name. They belong to the model cache and
 * outlive any one match: layers use them as they are or clone them, and never dispose them.
 */
export type Kit = { get(name: KitPiece): T.BufferGeometry };

/** One material for every kit piece: the colour is all in the vertices. */
export function kitMaterial() {
  return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
}

/** Reads a loaded `kit.glb` scene; null if a piece is missing (an outdated or broken file). */
export function readKit(scene: T.Object3D): Kit | null {
  const pieces = new Map<string, T.BufferGeometry>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh) return;
    pieces.set(mesh.name, mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
  });
  if (KIT_PIECES.some((name) => !pieces.get(name)?.attributes.color)) return null;
  return { get: (name) => pieces.get(name)! };
}

/**
 * A geometry in the one layout every merged scenery mesh uses: no index, float position,
 * normal and RGB colour (the GLB stores colours as normalised RGBA integers).
 */
export function plain(source: T.BufferGeometry, color?: T.ColorRepresentation) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) if (!["position", "normal", "color"].includes(name)) geometry.deleteAttribute(name);
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const count = geometry.attributes.position.count;
  const rgb = new Float32Array(count * 3);
  const from = geometry.attributes.color;
  const tint = color === undefined ? null : new T.Color(color);
  for (let i = 0; i < count; i++) {
    if (tint) tint.toArray(rgb, i * 3);
    else if (from) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = from.getComponent(i, k);
    else rgb.fill(1, i * 3, i * 3 + 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(rgb, 3));
  return geometry;
}

/** A plain copy of a kit piece moved into place, for merging several into one mesh. */
export function placed(kit: Kit, name: KitPiece, matrix: T.Matrix4) {
  return plain(kit.get(name)).applyMatrix4(matrix);
}

/** Merges plain geometries into one (and frees the inputs); an empty geometry if there are none. */
export function merged(parts: T.BufferGeometry[]) {
  const out = parts.length ? mergeGeometries(parts) ?? new T.BufferGeometry() : new T.BufferGeometry();
  parts.forEach((g) => g.dispose());
  return out;
}

/** Metres per slice, as for the islands. Shorter ones save fewer triangles than their extra draws cost. */
const SLICE = 65;

/**
 * Merges like `merged`, but into slices along the route (z). One mesh for a whole course is never
 * out of view, so every frame would pay for all of it, twice with shadows.
 */
export function mergedSlices(parts: readonly T.BufferGeometry[]) {
  const slices = new Map<number, T.BufferGeometry[]>();
  for (const part of parts) {
    part.computeBoundingBox();
    const { min, max } = part.boundingBox!;
    const key = Math.floor((min.z + max.z) / 2 / SLICE);
    const slice = slices.get(key);
    if (slice) slice.push(part);
    else slices.set(key, [part]);
  }
  return Array.from(slices.values(), merged);
}

const matrix = new T.Matrix4(), quaternion = new T.Quaternion(), euler = new T.Euler();
/** Transform from position, yaw (around y) and per-axis scale. */
export function transform(x: number, y: number, z: number, yaw = 0, sx = 1, sy = sx, sz = sx) {
  quaternion.setFromEuler(euler.set(0, yaw, 0));
  return matrix.clone().compose(new T.Vector3(x, y, z), quaternion, new T.Vector3(sx, sy, sz));
}

export type Spot = { x: number; y: number; z: number; yaw: number; scale: number };

/** One instanced mesh of a kit piece at each spot (a single draw call per piece). */
export function kitInstances(kit: Kit, name: KitPiece, spots: readonly Spot[], material: T.Material, castShadow = true) {
  const mesh = new T.InstancedMesh(kit.get(name), material, Math.max(1, spots.length));
  mesh.count = spots.length;
  spots.forEach((s, i) => mesh.setMatrixAt(i, transform(s.x, s.y, s.z, s.yaw, s.scale)));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = castShadow;
  castInstancedShadow(mesh);
  mesh.receiveShadow = true;
  return mesh;
}
