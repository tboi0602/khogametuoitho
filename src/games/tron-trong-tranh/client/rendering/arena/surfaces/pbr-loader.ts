import * as T from "three";
import { qualityTiers, type QualityTier } from "../../quality/tiers";
import { fetchCachedTexture } from "../../cache/asset-cache";

/** Finishes that have pre-baked 3-tier WebP PBR sets under public/games/tron-trong-tranh/textures/. */
export const pbrTextureFinishes = new Set<string>([
  "brick_aged",
  "mahogany",
  "parquet",
  "marble",
  "concrete_raw",
  "wood",
  "damask_green",
  "damask_red",
  "damask_blue",
  "checker",
  "marble_dot",
  "tile_emerald",
  "tile_kitchen",
  "hex_blue",
  "ceiling_coffer",
  "grass_turf",
  "barn_red",
  "hay_bale",
  "checker_navy",
  "hotel_blue",
  "pool_tile",
  "backrooms_wall",
  "backrooms_carpet",
  "sewer_brick",
]);

type LoadedSet = {
  albedo?: T.Texture;
  normal?: T.Texture;
  orm?: T.Texture;
};

/**
 * Applies the active QualityTier (512 / 1024 / 2048 WebP textures, anisotropy,
 * normal maps toggle and environment reflection intensity) to every material
 * inside `room`. Switching tiers swaps GPU textures cleanly without leaks.
 */
export function pbrController(room: T.Group, maxAnisotropy: number) {
  let currentTier: QualityTier | null = null;
  let token = 0;
  let disposed = false;
  const owned = new Set<T.Texture>();

  function configure(tex: T.Texture, srgb: boolean, aniso: number) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = Math.min(maxAnisotropy, aniso);
    tex.needsUpdate = true;
    owned.add(tex);
    return tex;
  }

  async function loadUrl(url: string, srgb: boolean, aniso: number) {
    const t = await fetchCachedTexture(url);
    if (!t) return null;
    if (disposed) {
      t.dispose();
      return null;
    }
    return configure(t, srgb, aniso);
  }

  async function apply(
    tier: QualityTier,
    onProgress?: (loaded: number, total: number) => void,
    preload = false,
  ) {
    if (disposed || currentTier === tier) {
      onProgress?.(1, 1);
      return;
    }
    currentTier = tier;
    const run = ++token;
    const cfg = qualityTiers[tier];

    const byFinish = new Map<string, T.MeshStandardMaterial[]>();
    const allMats = new Set<T.MeshStandardMaterial>();
    room.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.userData.glbProp) {
        o.castShadow = Boolean(cfg.glbShadows && o.userData.shadowEligible);
      }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof T.MeshStandardMaterial)) continue;
        allMats.add(m);
        const finish = m.userData.finish as string | undefined;
        if (finish && pbrTextureFinishes.has(finish)) {
          const list = byFinish.get(finish) ?? [];
          list.push(m);
          byFinish.set(finish, list);
        }
      }
    });

    // Immediate cheap tier switches: anisotropy, normal scale & env reflections.
    for (const m of allMats) {
      const baseEnv = (m.userData.baseEnv as number | undefined) ?? 0.55;
      m.envMapIntensity = baseEnv * cfg.envScale;
      if (m.normalMap) {
        m.normalScale.set(cfg.normalMaps ? 1 : 0, cfg.normalMaps ? 1 : 0);
      }
      for (const t of [m.map, m.normalMap, m.roughnessMap]) {
        if (t) {
          t.anisotropy = Math.min(maxAnisotropy, cfg.aniso);
          t.needsUpdate = true;
        }
      }
    }

    const entries = Array.from(byFinish);
    const total = entries.length;
    if (!total) {
      onProgress?.(1, 1);
      return;
    }
    let done = 0;
    onProgress?.(0, total);

    const nextFrame = () =>
      new Promise<void>((r) =>
        typeof requestAnimationFrame === "function"
          ? requestAnimationFrame(() => r())
          : setTimeout(r, 0),
      );

    // Cap normal & ORM maps at 1024px ("med") even on High tier to halve uncompressed
    // GPU VRAM (~340 MB instead of ~720 MB) while keeping full 2048px albedo crispness!
    const detailDir = cfg.textureDir === "high" ? "med" : cfg.textureDir;
    const batchSize = preload ? 4 : 3;

    for (let i = 0; i < entries.length; i += batchSize) {
      if (disposed || run !== token) return;
      const chunk = entries.slice(i, i + batchSize);
      await Promise.all(
        chunk.map(async ([finish, mats]) => {
          const albedoBase = `/games/tron-trong-tranh/textures/${finish}/${cfg.textureDir}`;
          const detailBase = `/games/tron-trong-tranh/textures/${finish}/${detailDir}`;
          const set: LoadedSet = {};
          const [albedo, normal, orm] = await Promise.all([
            loadUrl(`${albedoBase}/albedo.webp`, true, cfg.aniso),
            cfg.normalMaps
              ? loadUrl(`${detailBase}/normal.webp`, false, cfg.aniso)
              : null,
            cfg.normalMaps
              ? loadUrl(`${detailBase}/orm.webp`, false, cfg.aniso)
              : null,
          ]);
          if (disposed || run !== token) {
            albedo?.dispose();
            normal?.dispose();
            orm?.dispose();
            return;
          }
          if (albedo) set.albedo = albedo;
          if (normal) set.normal = normal;
          if (orm) set.orm = orm;
          for (const m of mats) {
            const prev = m.userData.pbrTextures as LoadedSet | undefined;
            if (set.albedo) m.map = set.albedo;
            if (set.normal) {
              m.normalMap = set.normal;
              m.normalScale.set(1, 1);
            } else {
              m.normalMap = null;
            }
            if (set.orm) {
              m.aoMap = set.orm;
              m.roughnessMap = set.orm;
              m.metalnessMap = set.orm;
              m.roughness = 1;
              m.metalness = 1;
            } else {
              m.aoMap = null;
              m.roughnessMap = null;
              m.metalnessMap = null;
              m.roughness = 0.82;
              m.metalness = 0.05;
            }
            m.needsUpdate = true;
            if (prev) {
              for (const old of [prev.albedo, prev.normal, prev.orm]) {
                if (
                  old &&
                  old !== set.albedo &&
                  old !== set.normal &&
                  old !== set.orm
                ) {
                  owned.delete(old);
                  disposeTexture(old);
                }
              }
            }
            m.userData.pbrTextures = set;
          }
          done++;
          onProgress?.(done, total);
        }),
      );
      if (!preload && i + batchSize < entries.length) await nextFrame();
    }
  }

  function disposeTexture(tex: T.Texture) {
    if (typeof ImageBitmap !== "undefined" && tex.image instanceof ImageBitmap) {
      tex.image.close();
    }
    tex.dispose();
  }

  function dispose() {
    disposed = true;
    token++;
    for (const tex of owned) disposeTexture(tex);
    owned.clear();
  }

  return { apply, dispose };
}
