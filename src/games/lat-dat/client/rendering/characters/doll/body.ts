import * as T from "three";
import { LEG_SCALE, ARM_SCALE, PARTS, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { lookColors, type Look } from "../../../../logic/look";
import { buildHair } from "./hair";
import { buildFace } from "./face";
import { buildHat } from "./hats";
import { buildOutfitExtras, outfitMaterial, outfitPalette } from "./outfit";
import { clayMaterial, disposeTree } from "./material";
import { mergeClay } from "./merge-clay";
import { shadowMaterial } from "../../shadow-materials";
import type { DollMesh } from "./doll-mesh";
import { createRig, fitSleeve } from "./skeleton";

/**
 * The doll: one seamless body (`doll.glb`, or the code sculpt as a fallback, see doll-mesh.ts)
 * skinned to a bone hierarchy that copies the physics parts' rotations (`skeleton.ts`).
 * Clothing is painted per pixel; face, nose, hair and hat ride on the head socket, outfit
 * pieces on the chest socket.
 */

/** Falling faster than this (m/s, from the drawn pelvis) shows the scared face. */
const SCARED_FALL_SPEED = 5.5;
/** No fingertip or toe gets farther than this (m) from the pelvis, however the doll is stretched. */
const REACH = 2.5;

export type DollModel = {
  /** One target per physics part, in `PARTS` order: write each part's world transform here. */
  parts: T.Object3D[];
  root: T.Group;
  setLook(look: Look): void;
  /** Poses the skeleton from `parts`, then runs cosmetic animation (blinks, scared face). */
  update(dt: number): void;
  dispose(): void;
};

export function buildDoll(look: Look, mesh: DollMesh): DollModel {
  const geometry = new T.BufferGeometry();
  // The arrays are shared by every doll; each doll uploads its own GPU copy.
  geometry.setAttribute("position", new T.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute("color", new T.BufferAttribute(mesh.occlusion, 3));
  geometry.setAttribute("skinIndex", new T.BufferAttribute(mesh.skinIndex, 4));
  geometry.setAttribute("skinWeight", new T.BufferAttribute(mesh.skinWeight, 4));
  geometry.setAttribute("faceGroup", new T.BufferAttribute(mesh.faceGroups, 1));
  if (mesh.index) geometry.setIndex(new T.BufferAttribute(mesh.index, 1));

  const root = new T.Group();
  const rig = createRig();
  const pelvisBone = rig.bones[PART_INDEX.pelvis];
  root.add(pelvisBone);

  const { material, setPalette } = outfitMaterial();
  const body = new T.SkinnedMesh(geometry, material);
  body.castShadow = body.receiveShadow = true;
  body.customDepthMaterial = shadowMaterial();
  // Bones move far from the bind pose, so the bounds follow the pelvis (see `update`).
  body.boundingSphere = new T.Sphere(new T.Vector3(), REACH);
  root.add(body);
  root.updateMatrixWorld(true);
  body.bind(new T.Skeleton(rig.bones), body.matrixWorld);
  // Apply after binding so the mesh and its accessories grow together.
  const headBone = rig.bones[PART_INDEX.head];
  headBone.scale.setScalar(1.36);
  headBone.position.y -= 0.055;
  // Lengthen in each bone's bind frame, leaving shoulder width and hand
  // thickness alone. Scaling the parent bone also distorts a bent elbow.
  const stretch = new T.Matrix4().makeScale(1, ARM_SCALE, 1);
  for (const side of ["L", "R"] as const) {
    const thigh = rig.bones[PART_INDEX[`thigh${side}`]];
    thigh.scale.setScalar(LEG_SCALE);
    const upper = PART_INDEX[`upperArm${side}`], lower = PART_INDEX[`lowerArm${side}`];
    body.skeleton.boneInverses[upper].premultiply(stretch);
    body.skeleton.boneInverses[lower].premultiply(stretch);
    rig.bones[lower].position.y *= ARM_SCALE;
  }
  const sleeves = [fitSleeve(body.skeleton, "L"), fitSleeve(body.skeleton, "R")];

  // Physics transforms land here; `update` turns them into bone rotations.
  const targets = PARTS.map((spec) => {
    const target = new T.Object3D();
    target.position.set(...spec.at);
    return target;
  });

  const head = rig.sockets[PART_INDEX.head];
  const chest = rig.sockets[PART_INDEX.chest];
  const face = buildFace(mesh);
  head.add(face.mesh);
  const skinMaterial = clayMaterial();
  const nose = new T.Mesh(mesh.noses[0], skinMaterial);

  const hairMaterial = clayMaterial({ roughness: 0.75 });
  // What is worn, baked per socket (merge-clay.ts).
  let worn: T.Object3D[] = [];
  const drop = () => {
    for (const pieces of worn) { pieces.removeFromParent(); disposeTree(pieces); }
    worn = [];
  };

  function setLook(next: Look) {
    const c = lookColors(next);
    setPalette(outfitPalette(next.outfit, c), next.outfit);
    hairMaterial.color.set(c.hair);
    skinMaterial.color.set(c.skin);
    nose.geometry = mesh.noses[next.nose] ?? mesh.noses[0];
    face.setStyle(next.face);
    drop();
    const hat = buildHat(next.hat, c.shirt);
    const hair = buildHair(c.style, hairMaterial, hat !== null);
    const extras = buildOutfitExtras(next.outfit, c, mesh);
    const onHead = mergeClay([nose, hair, hat]), onChest = mergeClay([extras]);
    head.add(onHead);
    chest.add(onChest);
    worn = [onHead, onChest];
    // Only the baked copies are drawn. The nose geometry belongs to the model cache.
    hair?.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    if (hat) disposeTree(hat);
    if (extras) disposeTree(extras);
  }
  setLook(look);

  let lastY: number | null = null;
  return {
    parts: targets,
    root,
    setLook,
    update(dt: number) {
      rig.pose(targets, dt);
      for (const fit of sleeves) fit();
      body.boundingSphere!.center.copy(targets[PART_INDEX.pelvis].position);
      const y = targets[PART_INDEX.pelvis].position.y;
      const fallSpeed = lastY !== null && dt > 0 ? (lastY - y) / dt : 0;
      lastY = y;
      face.update(dt, fallSpeed > SCARED_FALL_SPEED);
    },
    dispose() {
      drop();
      face.dispose();
      // Shared attributes stay alive in the cache; disposing frees only this doll's GPU copy.
      geometry.dispose();
      material.dispose();
      hairMaterial.dispose();
      skinMaterial.dispose();
      body.customDepthMaterial?.dispose();
      body.skeleton.dispose();
    },
  };
}
