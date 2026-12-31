import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as T from "three";
import { expect, it, vi } from "vitest";
import {
  adventureTop,
  animeTop,
  bareShoulders,
  bodyBuild,
  cuteCut,
  festivalCut,
  lookColors,
  NO_SHIRT,
  type BodyBuild,
  type Look,
} from "../../../../../logic/look";
import { PART_INDEX, PARTS, TORSO_SCALE } from "../../../../../logic/ragdoll/anatomy";
import { outfits } from "../../../../components/wardrobe";
import { buildDoll } from "../body";
import { readDoll } from "../doll-mesh";
import { animeShirt } from "./anime-shirt";
import { fabric, torso } from "./fabric";
import { pantsBase } from "./pants-base";
import { scoutCape } from "./scout-cape";
import { seaOutfit } from "./sea-outfit";
import { battleArmor, flameCoat } from "./shinobi-armor";
import { shirt } from "./shirt";
import { trousers } from "./trousers";

vi.mock("../face", () => ({
  buildFace: () => ({ mesh: new T.Group(), update() {}, dispose() {}, setStyle() {} }),
}));

async function loadBody() {
  const bytes = await readFile("public/games/lat-dat/models/doll.glb");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, "");
  return readDoll(scene)!;
}

type BakedLayer = {
  mesh: T.Mesh;
  bindY: Float32Array;
};

/** Bake a SkinnedMesh's current posed vertices in the torso/waist band for fast raycasting. */
function bakeSkinned(skinned: T.SkinnedMesh, filterTri?: (a: number, b: number, c: number) => boolean): BakedLayer {
  const src = skinned.geometry;
  const pos = src.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const bindY = new Float32Array(pos.count);
  const kept: number[] = [];
  const used = new Uint8Array(pos.count);
  if (src.index) {
    const idx = src.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2];
      const ya = pos.getY(a),
        yb = pos.getY(b),
        yc = pos.getY(c);
      if (Math.max(ya, yb, yc) < 0.65 || Math.min(ya, yb, yc) > 1.66) continue;
      if (filterTri && !filterTri(a, b, c)) continue;
      kept.push(a, b, c);
      used[a] = used[b] = used[c] = 1;
    }
  }
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (src.index && !used[i]) continue;
    v.fromBufferAttribute(pos, i);
    bindY[i] = v.y;
    skinned.applyBoneTransform(i, v);
    out[i * 3] = v.x;
    out[i * 3 + 1] = v.y;
    out[i * 3 + 2] = v.z;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(out, 3));
  if (src.index) g.setIndex(kept);
  g.computeBoundingSphere();
  return { mesh: new T.Mesh(g, new T.MeshBasicMaterial({ side: T.FrontSide })), bindY };
}

function hitBindY(layer: BakedLayer, hit: T.Intersection): number {
  const f = hit.face;
  if (!f) return 0;
  return (layer.bindY[f.a] + layer.bindY[f.b] + layer.bindY[f.c]) / 3;
}

function buildLayer(body: T.SkinnedMesh, build: BodyBuild, fill: (f: ReturnType<typeof fabric>) => void): T.SkinnedMesh {
  const f = fabric(build);
  fill(f);
  const mesh = new T.SkinnedMesh(f.finish(), new T.MeshBasicMaterial());
  mesh.bind(body.skeleton, body.bindMatrix);
  return mesh;
}

const BASE_SHAPE: [number, number, number, number?][] = [
  [1.005, 0.273, 0.316, 0.045],
  [1.07, 0.29, 0.352, 0.057],
  [1.15, 0.282, 0.353, 0.065],
  [1.28, 0.268, 0.316, 0.045],
  [1.395, 0.268, 0.277, 0.021],
  [1.49, 0.309, 0.25, 0.006],
  [1.55, 0.367, 0.217],
  [1.598, 0.323, 0.201],
  [1.64, 0.226, 0.169],
  [1.657, 0.123, 0.112],
];

type PoseSpec = {
  name: string;
  chestPitch: number;
  chestYaw?: number;
  chestRoll?: number;
  armPitch?: number;
  legStride?: number;
  hemShiftZ?: number;
};

const POSES: PoseSpec[] = [
  { name: "stand", chestPitch: 0 },
  { name: "crouch", chestPitch: 0.75, armPitch: -0.4, legStride: 0.35 },
  { name: "deepBend", chestPitch: 1.25, armPitch: -0.8, legStride: 0.45 },
  { name: "bendTwist", chestPitch: 0.9, chestYaw: 0.38, chestRoll: 0.25, hemShiftZ: 0.018 },
  { name: "archBack", chestPitch: -0.5, armPitch: -2.2, hemShiftZ: -0.018 },
  { name: "runSway", chestPitch: 0.45, chestYaw: -0.32, legStride: 0.75, hemShiftZ: 0.019 },
];

function applyPose(model: ReturnType<typeof buildDoll>, body: T.SkinnedMesh, spec: PoseSpec) {
  for (const part of model.parts) part.quaternion.identity();
  const qChest = new T.Quaternion().setFromEuler(
    new T.Euler(spec.chestPitch, spec.chestYaw ?? 0, spec.chestRoll ?? 0, "XYZ"),
  );
  model.parts[PART_INDEX.chest].quaternion.copy(qChest);
  model.parts[PART_INDEX.head].quaternion.copy(qChest);
  const armQ = new T.Quaternion().setFromEuler(new T.Euler(spec.armPitch ?? 0, 0, 0, "XYZ"));
  const armWorld = qChest.clone().multiply(armQ);
  model.parts[PART_INDEX.upperArmL].quaternion.copy(armWorld);
  model.parts[PART_INDEX.lowerArmL].quaternion.copy(armWorld);
  model.parts[PART_INDEX.upperArmR].quaternion.copy(armWorld);
  model.parts[PART_INDEX.lowerArmR].quaternion.copy(armWorld);
  const stride = spec.legStride ?? 0;
  model.parts[PART_INDEX.thighL].quaternion.setFromEuler(new T.Euler(-stride, 0, 0, "XYZ"));
  model.parts[PART_INDEX.shinL].quaternion.setFromEuler(new T.Euler(stride * 0.5, 0, 0, "XYZ"));
  model.parts[PART_INDEX.thighR].quaternion.setFromEuler(new T.Euler(stride * 0.7, 0, 0, "XYZ"));
  model.parts[PART_INDEX.shinR].quaternion.setFromEuler(new T.Euler(stride * 0.9, 0, 0, "XYZ"));
  model.update(0);
  if (spec.hemShiftZ) {
    body.skeleton.bones[PARTS.length + 2].position.set(0, 0, spec.hemShiftZ);
    body.skeleton.bones[PARTS.length + 3].position.set(0, 0, spec.hemShiftZ);
  }
  model.root.updateMatrixWorld(true);
}

/**
 * Cast inward rays around the posed torso from radius 0.9m toward the spine centerline.
 * Only compares hits on the facing side of the spine (distance < 0.9m) and same local bind height.
 */
function findPenetrations(
  outer: BakedLayer,
  inner: BakedLayer,
  pelvisBone: T.Bone,
  chestBone: T.Bone,
  anglesDeg: number[],
  heights: number[],
) {
  const ray = new T.Raycaster();
  const origin = new T.Vector3();
  const dir = new T.Vector3();
  const p0 = new T.Vector3();
  const p1 = new T.Vector3();
  const c0 = new T.Vector3();
  const qPelvis = new T.Quaternion();
  const qChest = new T.Quaternion();
  const qBlend = new T.Quaternion();
  pelvisBone.getWorldPosition(p0);
  chestBone.getWorldPosition(p1);
  pelvisBone.getWorldQuaternion(qPelvis);
  chestBone.getWorldQuaternion(qChest);
  const axis = new T.Vector3();
  const worst = { depth: 0, y: 0, deg: 0, outY: 0, inY: 0, count: 0 };

  for (const y of heights) {
    const t = torso(y)[2];
    qBlend.copy(qPelvis).slerp(qChest, t);
    const dyPelvis = (y - 0.95) * TORSO_SCALE;
    const dyChest = (y - 1.15) * TORSO_SCALE;
    const centerP = p0.clone().add(new T.Vector3(0, dyPelvis, 0).applyQuaternion(qPelvis));
    const centerC = p1.clone().add(new T.Vector3(0, dyChest, 0).applyQuaternion(qChest));
    c0.lerpVectors(centerP, centerC, t);

    for (const deg of anglesDeg) {
      const a = (deg * Math.PI) / 180;
      axis.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(qBlend).normalize();
      origin.copy(c0).addScaledVector(axis, 0.9);
      dir.copy(axis).negate();
      ray.set(origin, dir);
      const outHit = ray
        .intersectObject(outer.mesh, false)
        .find((h) => h.distance < 0.88 && Math.abs(hitBindY(outer, h) - y) < 0.09);
      if (!outHit) continue;
      const outY = hitBindY(outer, outHit);
      const inHit = ray
        .intersectObject(inner.mesh, false)
        .find((h) => h.distance < 0.88 && Math.abs(hitBindY(inner, h) - outY) < 0.09);
      if (!inHit) continue;
      const depth = outHit.distance - inHit.distance;
      if (depth > 0.002 && depth < 0.15) {
        worst.count++;
        if (depth > worst.depth) {
          worst.depth = depth;
          worst.y = y;
          worst.deg = deg;
          worst.outY = outY;
          worst.inY = hitBindY(inner, inHit);
        }
      }
    }
  }
  return worst;
}

it("keeps every preset free of pants, skin, and underlayer clipping across bending poses", async () => {
  const mesh = await loadBody();
  const model = buildDoll(outfits[0].look, mesh);
  const body = model.root.children.find((o) => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const pelvisBone = body.skeleton.bones[PART_INDEX.pelvis];
  const chestBone = body.skeleton.bones[PART_INDEX.chest];

  const fullCircle = Array.from({ length: 18 }, (_, i) => i * 20);
  const backWide = [100, 120, 140, 160, 180, 200, 220, 240, 260];
  const backNarrow = [140, 160, 180, 200, 220];
  const waistHeights = [1.04, 1.08, 1.13, 1.18];
  const torsoHeights = [1.04, 1.08, 1.14, 1.22, 1.32, 1.44];

  const findings: string[] = [];

  try {
    const seen = new Set<string>();
    for (const preset of outfits) {
      const key = `${preset.look.body}:${preset.look.outfit}:${preset.look.cut}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const look: Look = preset.look;
      const build = bodyBuild(look.body);
      model.setLook(look);
      const colors = lookColors(look);
      const top = new T.Color(colors.shirt);
      const bottom = new T.Color(colors.pants);
      const skinColor = new T.Color(colors.skin);

      const adv = adventureTop(look.outfit);
      const ani = animeTop(look.outfit);
      const cCut = cuteCut(look.cut);
      const fCut = festivalCut(look.cut);
      const isArmor = adv === "senju" || adv === "war" || adv === "frost";
      const isScout = adv === "scarf" || adv === "cape" || adv === "scout";
      const isCoat = adv === "flame" || adv === "winter";
      const isSleeveless = bareShoulders(look.outfit);

      const pantsOnly = buildLayer(body, build, (f) => {
        const wide =
          look.cut === 5 ||
          look.cut === 7 ||
          look.cut === 8 ||
          look.cut === 11 ||
          look.cut === 13 ||
          cCut === "jogger" ||
          fCut === "summer";
        const skirt = look.cut === 12 || look.cut === 14 || cCut === "pleated" || cCut === "ruffleSkirt";
        pantsBase(f, bottom, wide ? 0.009 : 0, skirt);
      });
      const hasWaistPiece = look.cut === 5 || look.cut >= 11;
      const fullTrousers = hasWaistPiece ? buildLayer(body, build, (f) => trousers(f, bottom, top, look.cut, skinColor)) : null;
      const shirtOnly = buildLayer(body, build, (f) => {
        shirt(f, look.outfit, top, bottom, skinColor);
      });
      const underOnly =
        isArmor || isScout || isCoat || adv === "sailor" || ani === "zoro" || ani === "naruto" || ani === "sakura"
          ? buildLayer(body, build, (f) => {
              f.loft(torso, BASE_SHAPE, new T.Color("#292c32"), 32);
            })
          : null;

      const outerShell = isArmor
        ? buildLayer(body, build, (f) => battleArmor(f, adv, top))
        : adv === "flame"
          ? buildLayer(body, build, (f) => flameCoat(f))
          : adv === "winter"
            ? buildLayer(body, build, (f) => seaOutfit(f, "winter", top))
            : adv === "sailor"
              ? buildLayer(body, build, (f) => seaOutfit(f, "sailor", top))
              : adv === "cape"
                ? buildLayer(body, build, (f) => scoutCape(f))
                : isScout
                  ? buildLayer(body, build, (f) => {
                      f.wrap(
                        [
                          [1.199, 0.303, 0.374, 0.063, 0.52],
                          [1.297, 0.291, 0.34, 0.042, 0.427],
                          [1.437, 0.302, 0.299, 0.013, 0.39],
                          [1.556, 0.393, 0.239, 0, 0.425],
                          [1.622, 0.305, 0.206, 0, 0.61],
                          [1.666, 0.148, 0.15, 0, 0.72],
                        ],
                        top,
                      );
                    })
                  : ani === "zoro" || ani === "naruto" || ani === "sakura"
                    ? buildLayer(body, build, (f) => animeShirt(f, ani, top, skinColor, BASE_SHAPE))
                    : null;

      const trunkAttr = body.geometry.attributes.trunk;
      const trunkOnlyFilter = trunkAttr
        ? (a: number, b: number, c: number) =>
            trunkAttr.getX(a) === 1 && trunkAttr.getX(b) === 1 && trunkAttr.getX(c) === 1
        : undefined;

      const trousersPos = fullTrousers?.geometry.attributes.position;
      const upperTrousersOnly = trousersPos
        ? (a: number, b: number, c: number) =>
            trousersPos.getY(a) >= 0.7 || trousersPos.getY(b) >= 0.7 || trousersPos.getY(c) >= 0.7
        : undefined;

      for (const spec of POSES) {
        applyPose(model, body, spec);
        const bakedShirt = bakeSkinned(shirtOnly);
        const bakedPants = bakeSkinned(pantsOnly);
        const bakedTrousers = fullTrousers ? bakeSkinned(fullTrousers, upperTrousersOnly) : null;
        const bakedSkin = isSleeveless ? bakeSkinned(body, trunkOnlyFilter) : null;
        const bakedUnder = underOnly ? bakeSkinned(underOnly) : null;
        const bakedOuter = outerShell ? bakeSkinned(outerShell) : null;

        // 1. PantsBase (and skirt/waistband) vs Shirt (skip open chest front of Luffy).
        const pAngles = ani === "luffy" ? backNarrow : fullCircle;
        const pClip = findPenetrations(bakedShirt, bakedPants, pelvisBone, chestBone, pAngles, waistHeights);
        if (pClip.count > 0) {
          findings.push(
            `[PANTS->SHIRT] ${preset.name} (outfit=${look.outfit},cut=${look.cut}) pose=${spec.name}: max=${(pClip.depth * 1000).toFixed(1)}mm at y=${pClip.y} deg=${pClip.deg} (outY=${pClip.outY.toFixed(2)} inY=${pClip.inY.toFixed(2)}, ${pClip.count} hits)`,
          );
        }
        // Check full trousers (including skirts/waistbands) above intentional belt/sash height.
        if (bakedTrousers) {
          const tHeights = [1.03, 1.06, 1.09, 1.13];
          const tClip = findPenetrations(bakedShirt, bakedTrousers, pelvisBone, chestBone, pAngles, tHeights);
          if (tClip.count > 0) {
            findings.push(
              `[TROUSERS->SHIRT] ${preset.name} (outfit=${look.outfit},cut=${look.cut}) pose=${spec.name}: max=${(tClip.depth * 1000).toFixed(1)}mm at y=${tClip.y} deg=${tClip.deg} (outY=${tClip.outY.toFixed(2)} inY=${tClip.inY.toFixed(2)}, ${tClip.count} hits)`,
            );
          }
        }

        // 2. Bare torso skin vs sleeveless garments (Luffy vest back/sides, Usopp bib).
        if (bakedSkin && look.outfit !== NO_SHIRT) {
          const sAngles = ani === "luffy" ? backNarrow : fullCircle;
          const sHeights =
            ani === "luffy" ? [1.04, 1.1, 1.18, 1.26, 1.34, 1.44, 1.54] : [1.05, 1.12, 1.2, 1.28, 1.36];
          const sClip = findPenetrations(bakedShirt, bakedSkin, pelvisBone, chestBone, sAngles, sHeights);
          if (sClip.count > 0) {
            findings.push(
              `[SKIN->SHIRT] ${preset.name} (outfit=${look.outfit}) pose=${spec.name}: max=${(sClip.depth * 1000).toFixed(1)}mm at y=${sClip.y} deg=${sClip.deg} (outY=${sClip.outY.toFixed(2)} inY=${sClip.inY.toFixed(2)}, ${sClip.count} hits)`,
            );
          }
        }

        // 3. Undershirt vs Outer Armor / Coat / Jacket / Cape / Sailor / Anime overlays.
        if (bakedOuter && bakedUnder) {
          const oAngles =
            isArmor || adv === "sailor" || ani === "zoro" || ani === "naruto"
              ? fullCircle
              : adv === "cape" || ani === "sakura"
                ? backNarrow
                : backWide;
          const oHeights =
            adv === "sailor"
              ? [1.02, 1.09, 1.38, 1.42]
              : ani === "zoro"
                ? [1.02, 1.06, 1.1]
                : ani === "naruto"
                  ? [1.01, 1.04, 1.48, 1.54, 1.6]
                  : ani === "sakura"
                    ? [1.01, 1.03]
                    : isScout && adv !== "cape"
                      ? [1.22, 1.28, 1.35, 1.42, 1.5]
                      : torsoHeights;
          const oClip = findPenetrations(bakedOuter, bakedUnder, pelvisBone, chestBone, oAngles, oHeights);
          if (oClip.count > 0) {
            findings.push(
              `[UNDER->OUTER] ${preset.name} (${adv ?? ani}) pose=${spec.name}: max=${(oClip.depth * 1000).toFixed(1)}mm at y=${oClip.y} deg=${oClip.deg} (outY=${oClip.outY.toFixed(2)} inY=${oClip.inY.toFixed(2)}, ${oClip.count} hits)`,
            );
          }
          if (isCoat || adv === "cape" || adv === "war" || ani === "sakura") {
            const innerBottom = bakedTrousers ?? bakedPants;
            const pcClip = findPenetrations(
              bakedOuter,
              innerBottom,
              pelvisBone,
              chestBone,
              backNarrow,
              [0.75, 0.85, 0.92, 0.98, 1.04, 1.1],
            );
            if (pcClip.count > 0) {
              findings.push(
                `[PANTS->COAT] ${preset.name} (${adv ?? ani}) pose=${spec.name}: max=${(pcClip.depth * 1000).toFixed(1)}mm at y=${pcClip.y} deg=${pcClip.deg} (outY=${pcClip.outY.toFixed(2)} inY=${pcClip.inY.toFixed(2)}, ${pcClip.count} hits)`,
              );
            }
          }
        }

        bakedShirt.mesh.geometry.dispose();
        bakedPants.mesh.geometry.dispose();
        bakedTrousers?.mesh.geometry.dispose();
        bakedSkin?.mesh.geometry.dispose();
        bakedUnder?.mesh.geometry.dispose();
        bakedOuter?.mesh.geometry.dispose();
      }

      pantsOnly.geometry.dispose();
      fullTrousers?.geometry.dispose();
      shirtOnly.geometry.dispose();
      underOnly?.geometry.dispose();
      outerShell?.geometry.dispose();
    }
  } finally {
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }

  if (findings.length) {
    console.log("\n=== CLIPPING FINDINGS ===\n" + findings.join("\n"));
  }
  expect(findings).toEqual([]);
}, 45000);
