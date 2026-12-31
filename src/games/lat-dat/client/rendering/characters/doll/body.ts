import * as T from "three";
import { LEG_SCALE, ARM_SCALE, TORSO_SCALE, PARTS, PART_INDEX, BIND_JOINTS, HIP_X } from "../../../../logic/ragdoll/anatomy";
import { animeGear, animeTop, bareShoulders, bodyBuild, lookColors, MINIMAL_NOSE, NOSES, type BodyBuild, type Look } from "../../../../logic/look";
import { vestSkin } from "./anime/vest-skin";
import { bareArms } from "./bare-arms";
import { bodyProfile } from "./body-shape";
import { createHemMotion } from "./garments/hem-motion";
import { buildHair } from "./hair";
import { buildFace } from "./face";
import { buildGlasses } from "./glasses";
import { buildHat } from "./hats";
import { dress, exposedSkin, type UniformOverride } from "./outfit";
import { disposeTree, hairMaterial as createHairMaterial, skinMaterial as createSkinMaterial } from "./material";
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
const SHOULDER_X = BIND_JOINTS.find(([name]) => name === "upperArmL")![2][0];
const HEAD_BIND_Y = BIND_JOINTS.find(([name]) => name === "head")![2][1] - BIND_JOINTS.find(([name]) => name === "chest")![2][1];

export type DollModel = {
  /** One target per physics part, in `PARTS` order: write each part's world transform here. */
  parts: T.Object3D[];
  /** Mounted scene-graph frames per part (parented to the skeleton bones inside `root`). */
  sockets: T.Object3D[];
  root: T.Group;
  setLook(look: Look): void;
  /** Poses the skeleton from `parts`, then runs cosmetic animation (blinks, scared face). */
  update(dt: number, held?: HeldItems): void;
  dispose(): void;
};

export function buildDoll(look: Look, mesh: DollMesh, options?: { uniform?: UniformOverride }): DollModel {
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

  const material = createSkinMaterial({ vertexColors: true });
  let markedSkin: T.MeshStandardMaterial | undefined;
  const body = new T.SkinnedMesh(geometry, material);
  body.castShadow = body.receiveShadow = true;
  body.customDepthMaterial = shadowMaterial();
  // Bones move far from the bind pose, so the bounds follow the pelvis (see `update`).
  body.boundingSphere = new T.Sphere(new T.Vector3(), REACH);
  root.add(body);
  root.updateMatrixWorld(true);
  body.bind(new T.Skeleton([...rig.bones, ...rig.ankles, ...hem.bones]), body.matrixWorld);

  // Snapshot the unscaled bind inverses so switching between Nam and Nữ cleanly re-applies proportions.
  const baseInverses = body.skeleton.boneInverses.map((m) => m.clone());

  // Apply trunk vertical scaling once (shared by both Nam and Nữ so physics height stays identical).
  const torsoStretch = new T.Matrix4().makeScale(1, TORSO_SCALE, 1);
  body.skeleton.boneInverses[PART_INDEX.pelvis].premultiply(torsoStretch);
  body.skeleton.boneInverses[PART_INDEX.chest].premultiply(torsoStretch);
  for (let i = 0; i < hem.bones.length; i++) {
    body.skeleton.boneInverses[PARTS.length + 2 + i].premultiply(torsoStretch);
  }
  rig.bones[PART_INDEX.chest].position.y *= TORSO_SCALE;
  for (const side of ["L", "R"] as const) {
    rig.bones[PART_INDEX[`thigh${side}`]].position.y *= TORSO_SCALE;
    rig.bones[PART_INDEX[`thigh${side}`]].scale.setScalar(LEG_SCALE);
    rig.bones[PART_INDEX[`upperArm${side}`]].position.y *= TORSO_SCALE;
    rig.bones[PART_INDEX[`lowerArm${side}`]].position.y *= ARM_SCALE;
  }

  let activeBuild: BodyBuild | null = null;
  let upperArms: ReturnType<typeof fitUpperArm>[] = [];
  const headBone = rig.bones[PART_INDEX.head];

  function applyBuild(build: BodyBuild) {
    if (build === activeBuild) return;
    activeBuild = build;
    const prof = bodyProfile(build);
    headBone.scale.set(prof.headScale[0], prof.headScale[1], prof.headScale[2]);
    headBone.position.y = HEAD_BIND_Y * TORSO_SCALE - prof.headDrop;

    // Lengthen & radially tailor arms and legs in each bone's own bind frame
    // so bent elbows and knees never shear, while Nam vs Nữ silhouettes differ clearly.
    const armScaleMat = new T.Matrix4().makeScale(prof.armRadius, ARM_SCALE, prof.armRadius);
    const legRadialMat = new T.Matrix4().makeScale(prof.legRadius, 1, prof.legRadius);
    for (const [idx, side] of (["L", "R"] as const).entries()) {
      const sign = side === "L" ? 1 : -1;
      const thigh = PART_INDEX[`thigh${side}`];
      const shin = PART_INDEX[`shin${side}`];
      const shoe = PARTS.length + idx;
      rig.bones[thigh].position.x = sign * HIP_X * prof.hipBoneScale;
      body.skeleton.boneInverses[thigh].copy(baseInverses[thigh]).premultiply(legRadialMat);
      body.skeleton.boneInverses[shin].copy(baseInverses[shin]).premultiply(legRadialMat);
      body.skeleton.boneInverses[shoe].copy(baseInverses[shoe]).premultiply(legRadialMat);

      const upper = PART_INDEX[`upperArm${side}`];
      const lower = PART_INDEX[`lowerArm${side}`];
      rig.bones[upper].position.x = sign * SHOULDER_X * prof.shoulderScale;
      body.skeleton.boneInverses[upper].copy(baseInverses[upper]).premultiply(armScaleMat);
      body.skeleton.boneInverses[lower].copy(baseInverses[lower]).premultiply(armScaleMat);
    }
    upperArms = [fitUpperArm(body.skeleton, "L"), fitUpperArm(body.skeleton, "R")];
  }

  let uncovered: ReturnType<typeof bareArms> | undefined;
  let uncoveredBuild: BodyBuild | null = null;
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
  const noseSkinMat = createSkinMaterial();
  const nose = new T.Mesh(mesh.noses[0], noseSkinMat);

  const hairMat = createHairMaterial({ vertexColors: true });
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
    const build = bodyBuild(next.body);
    applyBuild(build);
    const c = lookColors(next);
    const vest = animeTop(next.outfit) === "luffy";
    const sleeveless = bareShoulders(next.outfit);
    straw = animeGear(next.hat) === "straw";
    if (sleeveless && (!uncovered || uncoveredBuild !== build)) {
      uncovered?.geometry.dispose();
      uncovered = bareArms(mesh, rig.bones, build);
      uncoveredBuild = build;
      uncovered.update(straw);
      body.geometry = uncovered.geometry;
    } else if (!sleeveless && uncovered) {
      body.geometry = geometry;
      uncovered.geometry.dispose();
      uncovered = undefined;
      uncoveredBuild = null;
    }
    body.material = vest ? (markedSkin ??= vestSkin()) : material;
    body.material.color.set(c.skin);
    hairMat.color.set(c.hair);
    noseSkinMat.color.set(c.skin);

    const minimalNose = next.nose === MINIMAL_NOSE;
    const longNose = NOSES[next.nose] === "Mũi dài";
    let noseMesh: T.Mesh | null = null;
    if (!minimalNose) {
      nose.geometry = mesh.noses[longNose ? 1 : next.nose] ?? mesh.noses[0];
      if (longNose) {
        nose.scale.set(0.85, 0.85, 2.25);
        nose.position.set(0, -0.004, (1 - 2.25) * 0.243);
      } else if (next.nose === 0) {
        // Adorable subtle chibi button nose (no longer a giant protruding potato).
        const s = build === "female" ? 0.36 : 0.44;
        nose.scale.set(s, s * 0.82, s * 0.62);
        nose.position.set(0, 0.012, (1 - s * 0.62) * 0.268);
      } else {
        const s = build === "female" ? 0.62 : 0.72;
        nose.scale.set(s, s * 0.88, s * 0.75);
        nose.position.set(0, 0.006, (1 - s * 0.75) * 0.258);
      }
      noseMesh = nose;
    }
    face.setStyle(next.face, build, minimalNose);
    drop();
    const uniform = options?.uniform;
    const hat = uniform === "ceremony" ? null : buildHat(next.hat, c.shirt);
    const hair = buildHair(c.style, hairMat, uniform === "ceremony" ? 1 : next.hat);
    const glasses = buildGlasses(next.glasses);
    const onHead = mergeClay([noseMesh, hair, hat, glasses]);
    head.add(onHead);
    const clothing = dress(body, next, c, uniform);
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
    sockets: rig.sockets,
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
      hairMat.dispose();
      noseSkinMat.dispose();
      body.customDepthMaterial?.dispose();
      body.skeleton.dispose();
    },
  };
}
