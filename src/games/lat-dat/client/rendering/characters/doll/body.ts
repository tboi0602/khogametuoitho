import * as T from "three";
import { LEG_SCALE, ARM_SCALE, TORSO_SCALE, PARTS, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { animeGear, animeTop, bareShoulders, lookColors, NOSES, type Look } from "../../../../logic/look";
import { vestSkin } from "./anime/vest-skin";
import { bareArms } from "./bare-arms";
import { createHemMotion } from "./garments/hem-motion";
import { buildHair } from "./hair";
import { buildFace } from "./face";
import { buildGlasses } from "./glasses";
import { buildHat } from "./hats";
import { dress, exposedSkin } from "./outfit";
import { clayMaterial, disposeTree } from "./material";
import { mergeClay } from "./merge-clay";
import { shadowMaterial } from "../../shadow-materials";
import type { DollMesh } from "./doll-mesh";
import type { HeldItems } from "./arm-pose";
import { createRig, fitUpperArm } from "./skeleton";

/**
 * The doll: one seamless body (`doll.glb`, or the code sculpt as a fallback, see doll-mesh.ts)
 * skinned to a bone hierarchy that copies the physics parts' rotations (`skeleton.ts`).
 * Skin and the dimensional clothing layer share a rig. The face, hair and hat use the head socket.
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
  update(dt: number, held?: HeldItems): void;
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
  geometry.setIndex(exposedSkin(mesh));
  geometry.setDrawRange(0, geometry.index!.count);

  const root = new T.Group();
  const rig = createRig();
  const pelvisBone = rig.bones[PART_INDEX.pelvis];
  root.add(pelvisBone);
  const hem = createHemMotion(pelvisBone);

  const material = clayMaterial({ vertexColors: true });
  let markedSkin: T.MeshStandardMaterial | undefined;
  const body = new T.SkinnedMesh(geometry, material);
  body.castShadow = body.receiveShadow = true;
  body.customDepthMaterial = shadowMaterial();
  // Bones move far from the bind pose, so the bounds follow the pelvis (see `update`).
  body.boundingSphere = new T.Sphere(new T.Vector3(), REACH);
  root.add(body);
  root.updateMatrixWorld(true);
  body.bind(new T.Skeleton([...rig.bones, ...rig.ankles, ...hem.bones]), body.matrixWorld);
  // Apply after binding so the mesh and its accessories grow together.
  // Stretch the trunk vertically in pelvis/chest/hem bind frames without distorting the round head or limbs.
  const torsoStretch = new T.Matrix4().makeScale(1, TORSO_SCALE, 1);
  body.skeleton.boneInverses[PART_INDEX.pelvis].premultiply(torsoStretch);
  body.skeleton.boneInverses[PART_INDEX.chest].premultiply(torsoStretch);
  for (let i = 0; i < hem.bones.length; i++) {
    body.skeleton.boneInverses[PARTS.length + 2 + i].premultiply(torsoStretch);
  }
  rig.bones[PART_INDEX.chest].position.y *= TORSO_SCALE;

  const headBone = rig.bones[PART_INDEX.head];
  headBone.scale.setScalar(1.36);
  headBone.position.y = headBone.position.y * TORSO_SCALE - 0.055;
  // Lengthen in each bone's bind frame, leaving shoulder width and hand
  // thickness alone. Scaling the parent bone also distorts a bent elbow.
  const stretch = new T.Matrix4().makeScale(1, ARM_SCALE, 1);
  for (const side of ["L", "R"] as const) {
    const thigh = rig.bones[PART_INDEX[`thigh${side}`]];
    thigh.position.y *= TORSO_SCALE;
    thigh.scale.setScalar(LEG_SCALE);
    const upper = PART_INDEX[`upperArm${side}`], lower = PART_INDEX[`lowerArm${side}`];
    rig.bones[upper].position.y *= TORSO_SCALE;
    body.skeleton.boneInverses[upper].premultiply(stretch);
    body.skeleton.boneInverses[lower].premultiply(stretch);
    rig.bones[lower].position.y *= ARM_SCALE;
  }
  const upperArms = [fitUpperArm(body.skeleton, "L"), fitUpperArm(body.skeleton, "R")];
  let uncovered: ReturnType<typeof bareArms> | undefined;
  let straw = false;
  let adjustClothes: (() => void) | undefined;

  // Physics transforms land here; `update` turns them into bone rotations.
  const targets = PARTS.map((spec) => {
    const target = new T.Object3D();
    target.position.set(...spec.at);
    return target;
  });

  const head = rig.sockets[PART_INDEX.head];
  const face = buildFace(mesh);
  head.add(face.mesh);
  const skinMaterial = clayMaterial();
  const nose = new T.Mesh(mesh.noses[0], skinMaterial);

  const hairMaterial = clayMaterial({ roughness: 0.56 }, 0.26);
  // Accessories are baked at the head socket. Clothing moves with the full skeleton.
  let worn: T.Object3D[] = [];
  const drop = () => {
    for (const pieces of worn) {
      pieces.removeFromParent();
      pieces.customDepthMaterial?.dispose();
      disposeTree(pieces);
    }
    worn = [];
  };

  function setLook(next: Look) {
    const c = lookColors(next);
    const vest = animeTop(next.outfit) === "luffy";
    const sleeveless = bareShoulders(next.outfit);
    straw = animeGear(next.hat) === "straw";
    if (sleeveless && !uncovered) {
      uncovered = bareArms(mesh, rig.bones);
      uncovered.update(straw);
      body.geometry = uncovered.geometry;
    } else if (!sleeveless && uncovered) {
      body.geometry = geometry;
      uncovered.geometry.dispose();
      uncovered = undefined;
    }
    body.material = vest ? (markedSkin ??= vestSkin()) : material;
    body.material.color.set(c.skin);
    hairMaterial.color.set(c.hair);
    skinMaterial.color.set(c.skin);
    const longNose = NOSES[next.nose] === "Mũi dài";
    nose.geometry = mesh.noses[longNose ? 1 : next.nose] ?? mesh.noses[0];
    nose.scale.z = longNose ? 2.35 : 1;
    nose.position.z = (1 - nose.scale.z) * 0.243;
    face.setStyle(next.face);
    drop();
    const hat = buildHat(next.hat, c.shirt);
    const hair = buildHair(c.style, hairMaterial, next.hat);
    const glasses = buildGlasses(next.glasses);
    const onHead = mergeClay([nose, hair, hat, glasses]);
    head.add(onHead);
    const clothing = dress(body, next, c);
    adjustClothes = clothing.adjustClothes;
    root.add(clothing.suit);
    worn = [onHead, clothing.suit];
    // Only the baked copies are drawn. The nose geometry belongs to the model cache.
    hair?.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    if (hat) disposeTree(hat);
    if (glasses) disposeTree(glasses);
  }
  setLook(look);

  let lastY: number | null = null;
  return {
    parts: targets,
    root,
    setLook,
    update(dt: number, held?: HeldItems) {
      rig.pose(targets, dt, held);
      hem.update(dt, root);
      adjustClothes?.();
      if (uncovered) uncovered.update(straw);
      else for (const fit of upperArms) fit();
      body.boundingSphere!.center.copy(targets[PART_INDEX.pelvis].position);
      const y = targets[PART_INDEX.pelvis].position.y;
      const fallSpeed = lastY !== null && dt > 0 ? (lastY - y) / dt : 0;
      lastY = y;
      face.update(dt, fallSpeed > SCARED_FALL_SPEED, held?.stunned);
    },
    dispose() {
      drop();
      face.dispose();
      // Shared attributes stay alive in the cache; disposing frees only this doll's GPU copy.
      geometry.dispose();
      uncovered?.geometry.dispose();
      material.dispose();
      markedSkin?.dispose();
      hairMaterial.dispose();
      skinMaterial.dispose();
      body.customDepthMaterial?.dispose();
      body.skeleton.dispose();
    },
  };
}
