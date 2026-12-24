import * as T from "three";
import { BIND_PARTS as PARTS, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { clayMaterial } from "./material";
import type { DollMesh } from "./doll-mesh";

/**
 * Outfits by index of `OUTFITS` (look.ts): tee, overalls, scarf, jacket.
 * Clothing is painted per pixel by the body material from the rest-pose position (sleeve end,
 * belt line, bib, straps, placket are planes and boxes), so edges are crisp at any distance.
 * An outfit decides each region's colour and may add a few pieces on the chest.
 */

export const REGIONS = ["skin", "shirt", "sleeve", "forearm", "bib", "strap", "placket", "pants", "shoe"] as const;
export type Region = (typeof REGIONS)[number];

const SHOE = new T.Color("#5b5468");
const WHITE = new T.Color("#fffaf2");
const CHEST_AT = new T.Vector3(...PARTS[PART_INDEX.chest].at);

// Region rules in GLSL, using the rest pose (metres from the feet, facing +Z). Group: 0 torso, 1 arm, 2 leg.
const REGION_GLSL = /* glsl */ `
int clothingRegion(vec3 p, float group) {
  // Arms (hands hang below the waist): sleeve, then forearm, then bare hand.
  if (group > 0.5 && group < 1.5) return p.y > 1.40 ? 2 : (p.y > 0.985 ? 3 : 0);
  // Heights alone decide the lower body (shoe, then trousers up to the waist), whichever bone a
  // vertex follows, so the waistline stays straight where legs and seat meet.
  if (p.y < 0.135 && group > 1.5) return 8;
  if (p.y < 1.06) return 7;
  if (p.y > 1.665) return 0;
  if (striped && p.y < 1.54 && mod(p.y - 1.06, 0.12) < 0.052) return 5;
  float ax = abs(p.x);
  bool front = p.z > 0.05;
  if (front && ax < 0.05 && p.y < 1.6) return 6;
  if (front && ax < 0.17 && p.y < 1.42) return 4;
  if (!striped && ax > 0.085 && ax < 0.15 && p.y >= 1.42) return 5;
  return 1;
}`;

/** The doll's body material: clay shading plus per-pixel clothing colours (see `setPalette`). */
export function outfitMaterial() {
  // Vertex colours carry the occlusion baked in Blender.
  const material = clayMaterial({ vertexColors: true });
  const clay = material.onBeforeCompile;
  const colors = REGIONS.map(() => new T.Color());
  const striped = { value: false };
  material.onBeforeCompile = (shader, renderer) => {
    clay(shader, renderer);
    shader.uniforms.regionColor = { value: colors };
    shader.uniforms.striped = striped;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float faceGroup;\nflat varying float vGroup;\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;\nvGroup = faceGroup;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nflat varying float vGroup;\nvarying vec3 vRest;\nuniform bool striped;\nuniform vec3 regionColor[${REGIONS.length}];\n${REGION_GLSL}`)
      // After <color_fragment>, so the baked occlusion in the vertex colours still darkens the creases.
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= regionColor[clothingRegion(vRest, vGroup)];");
  };
  material.customProgramCacheKey = () => "lat-dat-outfit";
  return {
    material,
    setPalette(palette: Record<Region, T.Color>, outfit: number) {
      striped.value = outfit === 4;
      REGIONS.forEach((region, i) => colors[i].copy(palette[region]));
    },
  };
}

type Colors = { skin: string; shirt: string; pants: string };

export function outfitPalette(outfit: number, colors: Colors): Record<Region, T.Color> {
  const skin = new T.Color(colors.skin), shirt = new T.Color(colors.shirt), pants = new T.Color(colors.pants);
  const tee: Record<Region, T.Color> = { skin, shirt, sleeve: shirt, forearm: skin, bib: shirt, strap: shirt, placket: shirt, pants, shoe: SHOE };
  if (outfit === 1) return { ...tee, bib: pants, strap: pants };
  if (outfit === 4) return { ...tee, strap: WHITE };
  if (outfit === 5) return { ...tee, shirt: WHITE, bib: WHITE, strap: WHITE, placket: pants };
  if (outfit === 3) {
    const jacket = shirt.clone().multiplyScalar(0.84);
    return { ...tee, shirt: jacket, sleeve: jacket, forearm: jacket, bib: jacket, strap: jacket, placket: shirt.clone().lerp(WHITE, 0.72) };
  }
  return tee;
}

function mesh(geometry: T.BufferGeometry, material: T.Material) {
  const m = new T.Mesh(geometry, material);
  m.castShadow = true;
  return m;
}

/** Small extra pieces in the chest socket's frame, or null. They own their materials. */
export function buildOutfitExtras(outfit: number, colors: Colors, doll: DollMesh): T.Object3D | null {
  const group = new T.Group();
  const onChest = (x: number, y: number, lift: number) => doll.surfacePoint(x, y, 1).add(new T.Vector3(0, 0, lift)).sub(CHEST_AT);
  if (outfit === 1) {
    const metal = clayMaterial({ color: "#f3e7c9", roughness: 0.35, metalness: 0.5 }, 0.1);
    for (const x of [-0.125, 0.125]) {
      const button = mesh(new T.SphereGeometry(0.026, 12, 8).scale(1, 1, 0.5), metal);
      button.position.copy(onChest(x, 1.405, 0.006));
      group.add(button);
    }
  } else if (outfit === 2) {
    const knit = clayMaterial({ color: colors.pants, roughness: 0.9 });
    // Wrapped round the slim neck under the head (about 0.13 m across, see TRUNK in doll.py).
    const ring = mesh(new T.TorusGeometry(0.165, 0.06, 12, 36), knit);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.69 - CHEST_AT.y, 0);
    const tail = mesh(new T.CapsuleGeometry(0.05, 0.2, 6, 12).scale(1, 1, 0.55), knit);
    tail.position.copy(onChest(0.12, 1.52, 0.035));
    tail.rotation.set(-0.3, 0, 0.18);
    group.add(ring, tail);
  } else if (outfit === 3) {
    const cloth = clayMaterial({ color: new T.Color(colors.shirt).multiplyScalar(0.84) });
    const collar = mesh(new T.TorusGeometry(0.17, 0.042, 10, 36), cloth);
    collar.rotation.x = Math.PI / 2 - 0.2;
    collar.position.set(0, 1.67 - CHEST_AT.y, -0.01);
    group.add(collar);
  } else {
    return null;
  }
  return group;
}
