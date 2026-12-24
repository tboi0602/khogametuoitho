import { shapeDoll } from "./shape-doll";
import * as T from "three";
import { PART_INDEX, type PartName } from "../../../../logic/ragdoll/anatomy";
import { sculptBody, type Group, type Kind } from "./sculpt";
import { skinWeights } from "./skeleton";

/**
 * The doll's rest-pose body as plain arrays, shared by every doll on the page. Each doll wraps
 * them in its own buffer attributes (disposing one doll must not free another's GPU buffers).
 * It comes from `doll.glb` (Blender, `scripts/lat-dat/blender/doll.py`), skinned there by bone
 * heat to one bone per physics part, or, when that file can't be loaded, from the code-sculpted
 * body in `sculpt.ts` with weights from `skinWeights`.
 */
export type DollMesh = {
  positions: Float32Array;
  normals: Float32Array;
  /** Baked ambient occlusion as an RGB multiplier. */
  occlusion: Float32Array;
  index: Uint16Array | Uint32Array | null;
  /** Per vertex: 0 torso and head, 1 arm, 2 leg (clothing rules in outfit.ts). */
  faceGroups: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  /** Nose shapes by index of `NOSES` (look.ts), in the head socket's frame. */
  noses: T.BufferGeometry[];
  /** Point on the body surface at (x, y) in rest pose, on the front (+1) or back (−1). */
  surfacePoint(x: number, y: number, side: 1 | -1): T.Vector3;
  /** Where a ray from `origin` (rest pose, inside the body) along `direction` leaves the body, or null. */
  castOut(origin: T.Vector3, direction: T.Vector3): T.Vector3 | null;
};

/** Order of the `_kind` / `_group` codes written by doll.py. */
const KINDS: readonly Kind[] = ["head", "neck", "chest", "belly", "upperArm", "forearm", "hand", "thigh", "shin", "foot"];
const GROUPS: readonly Group[] = ["torso", "armL", "armR", "legL", "legR"];
export const NOSE_COUNT = 3;

const groupCode = (g: Group) => (g === "torso" ? 0 : g === "armL" || g === "armR" ? 1 : 2);

function asFloat(attribute: T.BufferAttribute | T.InterleavedBufferAttribute, size: number) {
  const out = new Float32Array(attribute.count * size);
  for (let i = 0; i < attribute.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = attribute.getComponent(i, k);
  return out;
}

/** Ray casts against the rest mesh: onto the front or back, and outward from inside. */
function raySurface(positions: Float32Array, index: Uint16Array | Uint32Array | null) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  if (index) geometry.setIndex(new T.BufferAttribute(index, 1));
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const ray = new T.Raycaster();
  return {
    surfacePoint(x: number, y: number, side: 1 | -1) {
      ray.set(new T.Vector3(x, y, side * 2), new T.Vector3(0, 0, -side));
      const hit = ray.intersectObject(mesh)[0];
      return hit ? hit.point.clone() : new T.Vector3(x, y, 0);
    },
    castOut(origin: T.Vector3, direction: T.Vector3) {
      ray.set(origin, direction.clone().normalize());
      const hits = ray.intersectObject(mesh);
      return hits.length ? hits[hits.length - 1].point.clone() : null;
    },
  };
}

function finish(base: Omit<DollMesh, "skinIndex" | "skinWeight">, kinds: Kind[], groups: Group[]): DollMesh {
  const weights = skinWeights(base.positions, kinds, groups);
  return { ...base, skinIndex: weights.index, skinWeight: weights.weight };
}

/**
 * Blender's skin weights, re-indexed from the file's joint order to `PARTS` order, and each
 * vertex's clothing group from its strongest bone. Null if the body isn't skinned to all parts.
 */
function fileSkin(mesh: T.Mesh) {
  const skinned = mesh as T.SkinnedMesh;
  const joints = skinned.isSkinnedMesh ? skinned.skeleton.bones.map((bone) => PART_INDEX[bone.name as PartName]) : [];
  const index = mesh.geometry.attributes.skinIndex, weight = mesh.geometry.attributes.skinWeight;
  if (!index || !weight || joints.length !== Object.keys(PART_INDEX).length || joints.some((j) => j === undefined)) return null;
  const count = index.count;
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4), faceGroups = new Float32Array(count);
  const groupOf = Object.entries(PART_INDEX).reduce<number[]>((out, [name, i]) => {
    out[i] = name.startsWith("upperArm") || name.startsWith("lowerArm") ? 1 : name.startsWith("thigh") || name.startsWith("shin") ? 2 : 0;
    return out;
  }, []);
  for (let v = 0; v < count; v++) {
    let total = 0, best = 0, bestWeight = -1;
    for (let k = 0; k < 4; k++) {
      const part = joints[index.getComponent(v, k)];
      const w = weight.getComponent(v, k);
      skinIndex[v * 4 + k] = part;
      skinWeight[v * 4 + k] = w;
      total += w;
      if (w > bestWeight) { bestWeight = w; best = part; }
    }
    for (let k = 0; k < 4; k++) skinWeight[v * 4 + k] /= total || 1;
    faceGroups[v] = groupOf[best];
  }
  return { skinIndex, skinWeight, faceGroups };
}

/** Reads a loaded `doll.glb` scene; null if the body or a nose is missing or unlabelled. */
export function readDoll(scene: T.Object3D): DollMesh | null {
  const meshes = new Map<string, T.Mesh>();
  scene.traverse((o) => { if ((o as T.Mesh).isMesh) meshes.set(o.name, o as T.Mesh); });
  const bodyMesh = meshes.get("body");
  const body = bodyMesh?.geometry;
  const kindAttr = body?.attributes._kind;
  const groupAttr = body?.attributes._group;
  if (!body || !kindAttr || !groupAttr || !body.attributes.normal) return null;
  const noses: T.BufferGeometry[] = [];
  for (let i = 0; i < NOSE_COUNT; i++) {
    const nose = meshes.get(`nose_${i}`)?.geometry;
    if (!nose) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", nose.attributes.position.clone());
    g.setAttribute("normal", nose.attributes.normal.clone());
    if (nose.index) g.setIndex(nose.index.clone());
    noses.push(g);
  }
  const count = body.attributes.position.count;
  const kinds: Kind[] = new Array(count);
  const groups: Group[] = new Array(count);
  const faceGroups = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    kinds[i] = KINDS[Math.round(kindAttr.getX(i))] ?? "chest";
    groups[i] = GROUPS[Math.round(groupAttr.getX(i))] ?? "torso";
    faceGroups[i] = groupCode(groups[i]);
  }
  const positions = asFloat(body.attributes.position, 3);
  const normals = asFloat(body.attributes.normal, 3);
  const index = body.index ? (body.index.array as Uint16Array | Uint32Array).slice() : null;
  const occlusion = body.attributes.color ? asFloat(body.attributes.color, 3) : new Float32Array(count * 3).fill(1);
  if (body.attributes.color?.itemSize === 4) {
    // RGBA in the file: keep RGB.
    const rgba = asFloat(body.attributes.color, 4);
    for (let i = 0; i < count; i++) occlusion.set(rgba.subarray(i * 4, i * 4 + 3), i * 3);
  }
  shapeDoll(positions, faceGroups, normals, occlusion);
  const base = {
    positions,
    normals,
    occlusion: occlusion.length === count * 3 ? occlusion : occlusion.slice(0, count * 3),
    index,
    faceGroups,
    noses,
    ...raySurface(positions, index),
  };
  const skin = fileSkin(bodyMesh!);
  return skin ? { ...base, ...skin } : finish(base, kinds, groups);
}

/** The code-sculpted body (`sculpt.ts`) with simple round noses, for when doll.glb is unavailable. */
export function fallbackDoll(): DollMesh {
  const sculpt = sculptBody();
  // sculptBody caches its arrays. Never reshape the cached bind mesh in place.
  const positions = sculpt.positions.slice(), normals = sculpt.normals.slice();
  const occlusion = new Float32Array(positions.length).fill(1);
  shapeDoll(positions, Float32Array.from(sculpt.groups, groupCode), normals, occlusion);
  const noses = [0.045, 0.04, 0.06].map((r, i) => new T.SphereGeometry(r, 16, 12).scale(1, 0.85, i === 1 ? 1.4 : 1).translate(0, 0.02, 0.27));
  return finish({
    positions, normals, occlusion,
    index: null,
    faceGroups: sculpt.faceGroups,
    noses,
    ...raySurface(positions, null),
  }, sculpt.kinds, sculpt.groups);
}
