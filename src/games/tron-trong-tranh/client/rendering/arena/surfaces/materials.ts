import * as T from "three";
import type { Finish } from "../../../../logic/maps/geometry";
import { bake, upload, type Baked, type Layer } from "./layer";
import { brick, concrete, marble, tiles } from "./stone";
import { books, crate, painted, planks, plaster } from "./timber";
import { carpet, damask, grass, hay, wallpaper } from "./cloth";
import { ice, metal } from "./sheet";
import { art, mosaic, rug, stripes } from "./prints";

type Visible = Exclude<Finish, "boundary">;
const size = 512;

// Each finish: how to make it, world metres per repeat, reflection strength.
const recipes: Record<Visible, { make: () => Layer; unit: number; env: number }> = {
  grain: { make: () => painted(size), unit: 1.5, env: 0.45 },
  wood: { make: () => planks(size), unit: 1.6, env: 0.5 },
  crate: { make: () => crate(size), unit: 1, env: 0.3 },
  paper: { make: () => books(size), unit: 1.1, env: 0.3 },
  plaster: { make: () => plaster(size), unit: 2, env: 0.35 },
  damask: { make: () => damask(size), unit: 1.2, env: 0.4 },
  wallpaper: { make: () => wallpaper(size), unit: 1.6, env: 0.35 },
  carpet: { make: () => carpet(size), unit: 1, env: 0.2 },
  grass: { make: () => grass(size), unit: 1, env: 0.2 },
  hay: { make: () => hay(size), unit: 1.2, env: 0.2 },
  brick: { make: () => brick(size), unit: 1.4, env: 0.35 },
  concrete: { make: () => concrete(size), unit: 3, env: 0.35 },
  tile: { make: () => tiles(size, 4), unit: 1.9, env: 0.8 },
  checker: { make: () => tiles(size, 2, true), unit: 1.2, env: 0.8 },
  marble: { make: () => marble(size), unit: 3, env: 0.9 },
  metal: { make: () => metal(size), unit: 1.2, env: 1 },
  ice: { make: () => ice(size), unit: 1.9, env: 0.9 },
  rug: { make: () => rug(size), unit: 2.4, env: 0.2 },
  art: { make: () => art(size), unit: 1.4, env: 0.35 },
  stripes: { make: () => stripes(size), unit: 1.5, env: 0.3 },
  mosaic: { make: () => mosaic(size), unit: 1.2, env: 0.9 },
};

// Baking costs tens of milliseconds, so keep the bytes for later rounds.
const cache = new Map<Visible, Baked>();

/** World metres covered by one repeat of a finish's texture. */
export function patternUnit(kind: Finish) {
  return kind === "boundary" ? 1 : recipes[kind].unit;
}

/** A lit, textured material for one finish; box vertex colours tint it. */
export function finishMaterial(kind: Visible) {
  let baked = cache.get(kind);
  if (!baked) cache.set(kind, (baked = bake(recipes[kind].make())));
  const t = upload(baked);
  return grimy(new T.MeshStandardMaterial({
    vertexColors: true,
    map: t.map,
    normalMap: t.normalMap,
    aoMap: t.orm,
    roughnessMap: t.orm,
    metalnessMap: t.orm,
    roughness: 1,
    metalness: 1,
    envMapIntensity: recipes[kind].env,
  }));
}

/**
 * Dirt and bounce-shadow along the bottom of every upright face: walls darken
 * toward the skirting and props look planted on the floor rather than pasted.
 */
function grimy(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vGrimeY;\nvarying float vGrimeUp;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGrimeY = (modelMatrix * vec4(transformed, 1.0)).y;\nvGrimeUp = abs(normalize(mat3(modelMatrix) * objectNormal).y);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGrimeY;\nvarying float vGrimeUp;")
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb *= mix(1.0, mix(0.6, 1.0, smoothstep(0.0, 0.5, vGrimeY)), 1.0 - vGrimeUp);",
      );
  };
  material.customProgramCacheKey = () => "grime";
  return material;
}
