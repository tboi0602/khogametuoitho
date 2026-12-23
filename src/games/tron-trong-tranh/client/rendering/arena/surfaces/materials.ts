import * as T from "three";
import type { Finish } from "../../../../logic/maps/geometry";
import { pbrTextureFinishes } from "./pbr-loader";
import { bake, upload, type Baked, type Layer } from "./layer";
import { brick, concrete, marble, tiles } from "./stone";
import { books, crate, painted, planks, plaster } from "./timber";
import { carpet, damask, grass, hay, wallpaper } from "./cloth";
import { ice, metal } from "./sheet";
import { art, mosaic, rug, stripes } from "./prints";
import {
  baroqueDamask,
  brass,
  brickAged,
  ceilingCoffer,
  concreteRaw,
  fabric,
  hexBlue,
  mahoganyPanel,
  marbleDot,
  parquet,
  tileEmerald,
  tileKitchen,
} from "./mansion-surfaces";

type Visible = Exclude<Finish, "boundary">;
const size = 256;

// Each finish: how to make it, world metres per repeat, reflection strength.
const recipes: Record<Visible, { make: () => Layer; unit: number; env: number }> = {
  grain: { make: () => painted(size), unit: 1.5, env: 0.45 },
  wood: { make: () => planks(size), unit: 1.6, env: 0.5 },
  crate: { make: () => crate(size), unit: 1, env: 0.3 },
  paper: { make: () => books(size), unit: 1.1, env: 0.3 },
  plaster: { make: () => plaster(size), unit: 2, env: 0.35 },
  damask: { make: () => damask(size), unit: 1.2, env: 0.4 },
  damask_green: {
    make: () => baroqueDamask(size, [0.16, 0.28, 0.08], [0.46, 0.62, 0.16], 0, 131),
    unit: 1.4,
    env: 0.35,
  },
  damask_red: {
    make: () => baroqueDamask(size, [0.28, 0.06, 0.07], [0.55, 0.12, 0.14], 0, 133),
    unit: 1.4,
    env: 0.32,
  },
  damask_blue: {
    make: () => baroqueDamask(size, [0.22, 0.36, 0.44], [0.38, 0.54, 0.64], 0.16, 135),
    unit: 1.4,
    env: 0.32,
  },
  mahogany: { make: () => mahoganyPanel(size), unit: 2.2, env: 0.55 },
  parquet: { make: () => parquet(size), unit: 1.8, env: 0.65 },
  marble_dot: { make: () => marbleDot(size), unit: 1.6, env: 0.85 },
  tile_emerald: { make: () => tileEmerald(size), unit: 1.2, env: 0.9 },
  tile_kitchen: { make: () => tileKitchen(size), unit: 1.1, env: 0.7 },
  hex_blue: { make: () => hexBlue(size), unit: 1.1, env: 0.85 },
  brick_aged: { make: () => brickAged(size), unit: 1.6, env: 0.28 },
  concrete_raw: { make: () => concreteRaw(size), unit: 2.6, env: 0.3 },
  ceiling_coffer: { make: () => ceilingCoffer(size), unit: 3.2, env: 0.3 },
  grass_turf: { make: () => grass(size), unit: 4.0, env: 0.2 },
  barn_red: { make: () => planks(size), unit: 2.0, env: 0.32 },
  hay_bale: { make: () => hay(size), unit: 1.5, env: 0.18 },
  checker_navy: { make: () => tiles(size, 2, true), unit: 1.25, env: 0.92 },
  hotel_blue: { make: () => damask(size), unit: 1.4, env: 0.35 },
  pool_tile: { make: () => tiles(size, 6, false), unit: 1.0, env: 0.95 },
  backrooms_wall: { make: () => wallpaper(size), unit: 1.8, env: 0.28 },
  backrooms_carpet: { make: () => carpet(size), unit: 2.0, env: 0.16 },
  sewer_brick: { make: () => brickAged(size), unit: 1.6, env: 0.34 },
  fabric: { make: () => fabric(size), unit: 0.9, env: 0.2 },
  brass: { make: () => brass(size), unit: 1.2, env: 1.1 },
  wallpaper: { make: () => wallpaper(size), unit: 1.6, env: 0.35 },
  carpet: { make: () => carpet(size), unit: 1, env: 0.2 },
  grass: { make: () => grass(size), unit: 1, env: 0.2 },
  hay: { make: () => hay(size), unit: 1.2, env: 0.2 },
  brick: { make: () => brick(size), unit: 1.4, env: 0.35 },
  concrete: { make: () => concrete(size), unit: 3, env: 0.35 },
  tile: { make: () => tiles(size, 4), unit: 1.9, env: 0.8 },
  checker: { make: () => tiles(size, 2, true), unit: 1.1, env: 0.85 },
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
  // Finishes backed by pre-baked WebP PBR sets skip expensive procedural CPU baking
  // and receive their tier-sized WebP albedo/normal/ORM textures during preload.
  if (pbrTextureFinishes.has(kind)) {
    const mat = grimy(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.82,
        metalness: 0.05,
        envMapIntensity: recipes[kind].env,
      }),
    );
    mat.userData.finish = kind;
    mat.userData.baseEnv = recipes[kind].env;
    return mat;
  }
  let baked = cache.get(kind);
  if (!baked) cache.set(kind, (baked = bake(recipes[kind].make())));
  const t = upload(baked);
  const mat = grimy(
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: t.map,
      normalMap: t.normalMap,
      aoMap: t.orm,
      roughnessMap: t.orm,
      metalnessMap: t.orm,
      roughness: 1,
      metalness: 1,
      envMapIntensity: recipes[kind].env,
    }),
  );
  mat.userData.finish = kind;
  mat.userData.baseEnv = recipes[kind].env;
  return mat;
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
