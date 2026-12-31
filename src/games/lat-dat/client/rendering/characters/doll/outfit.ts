import * as T from "three";
import type { DollMesh } from "./doll-mesh";
import type { Look } from "../../../../logic/look";
import { bodyBuild, NO_PANTS, NO_SHIRT } from "../../../../logic/look";
import { fabric } from "./garments/fabric";
import { ceremonyUniform } from "./garments/ceremony-uniform";
import { skirtMotion } from "./garments/skirt-motion";
import { capeMotion } from "./garments/scout-cape";
import { shirt } from "./garments/shirt";
import { trousers } from "./garments/trousers";
import { clothMaterial, skinMaterial } from "./material";
import { shadowMaterial } from "../../shadow-materials";

type Colors = { shirt: string; pants: string; skin: string };
export type UniformOverride = "ceremony";

// Keep only exposed skin in the body draw. The neckline and cuffs overlap
// slightly, so the underlayer cannot poke through as the joints bend.
export function exposedSkin(mesh: DollMesh) {
  const visible: number[] = [];
  const keep = (v: number) => {
    const y = mesh.positions[v * 3 + 1];
    return mesh.faceGroups[v] === 1 ? y < 1.384 : y > 1.678;
  };
  for (let i = 0; i < (mesh.index?.length ?? mesh.positions.length / 3); i += 3) {
    const a = mesh.index?.[i] ?? i,
      b = mesh.index?.[i + 1] ?? i + 1,
      c = mesh.index?.[i + 2] ?? i + 2;
    if (keep(a) || keep(b) || keep(c)) visible.push(a, b, c);
  }
  return visible;
}

// One extra skinned draw per player. Clothing shares the doll's bone texture,
// including the shoulder correction and scaled arm and leg chains.
export function dress(
  body: T.SkinnedMesh,
  { outfit, cut, body: bodyKind = 0 }: Pick<Look, "outfit" | "cut"> & { body?: number },
  colors: Colors,
  uniform?: UniformOverride,
) {
  const f = fabric(bodyBuild(bodyKind)),
    top = new T.Color(colors.shirt),
    bottom = new T.Color(colors.pants),
    skin = new T.Color(colors.skin);
  if (uniform === "ceremony") {
    ceremonyUniform(f, skin);
  } else {
    trousers(f, bottom, top, cut, skin);
    shirt(f, outfit, top, bottom, skin);
  }
  if (!uniform && outfit === 2) {
    f.loft(
      "chest",
      [
        [1.59, 0.19, 0.17],
        [1.616, 0.246, 0.21],
        [1.664, 0.251, 0.215],
        [1.707, 0.22, 0.2],
        [1.72, 0.106, 0.104],
      ],
      bottom,
      28,
    );
    f.loft(
      "chest",
      [
        [1.313, 0.038, 0.02, 0.354, 0.145],
        [1.339, 0.064, 0.022, 0.344, 0.14],
        [1.424, 0.059, 0.024, 0.298, 0.12],
        [1.53, 0.058, 0.024, 0.238, 0.116],
        [1.65, 0.048, 0.033, 0.17, 0.1],
      ],
      bottom,
      16,
    );
  }
  if (!uniform && outfit === 3) {
    f.loft(
      "chest",
      [
        [1.57, 0.148, 0.095, -0.161],
        [1.609, 0.207, 0.128, -0.151],
        [1.68, 0.199, 0.129, -0.128],
        [1.7, 0.111, 0.06, -0.129],
      ],
      top,
      24,
    );
  }
  const plain = !uniform && outfit === NO_SHIRT && cut === NO_PANTS;
  const suit = new T.SkinnedMesh(f.finish(), plain
    ? skinMaterial({ vertexColors: true })
    : clothMaterial({ vertexColors: true }));
  suit.name = "outfit";
  suit.bind(body.skeleton, body.bindMatrix);
  suit.boundingSphere = body.boundingSphere;
  suit.castShadow = suit.receiveShadow = true;
  suit.customDepthMaterial = shadowMaterial();
  const cape = f.sections.cape && capeMotion(suit, f.sections.cape);
  const skirt = f.sections.skirt && skirtMotion(suit, f.sections.skirt);
  function adjustClothes() {
    (suit.geometry.getAttribute("position") as T.BufferAttribute).clearUpdateRanges();
    cape?.();
    skirt?.();
  }
  return { suit, adjustClothes: cape || skirt ? adjustClothes : undefined };
}
