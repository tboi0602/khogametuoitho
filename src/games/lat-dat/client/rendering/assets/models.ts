import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Level } from "../../../logic/levels/cloud-isle";
import { fallbackDoll, readDoll, type DollMesh } from "../characters/doll/doll-mesh";
import { fallbackKit } from "./kit-fallback";
import { readKit, type Kit } from "./kit";
import { MODEL_VERSION } from "./model-version";

/**
 * Loads the Blender-built models once per page (`scripts/lat-dat/build-models.mjs`). The URL
 * carries a content hash, so a rebuilt model is never served stale from the browser cache.
 * A file that can't be fetched or read falls back to the shapes drawn in code: the game still
 * plays, only plainer.
 */
export type Models = { kit: Kit; doll: DollMesh };

const URLS = {
  kit: `/games/lat-dat/models/kit.glb?v=${MODEL_VERSION}`,
  doll: `/games/lat-dat/models/doll.glb?v=${MODEL_VERSION}`,
};

let kitScene: Promise<Kit | null> | null = null;
let dollScene: Promise<DollMesh | null> | null = null;

async function parse<T>(url: string, read: (scene: import("three").Object3D) => T | null, onLoaded: () => void): Promise<T | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(await response.arrayBuffer(), "");
    const result = read(gltf.scene);
    if (!result) console.warn(`Lật Đật: ${url} thiếu chi tiết, dùng hình dự phòng.`);
    return result;
  } catch (error) {
    console.warn(`Lật Đật: không tải được ${url}, dùng hình dự phòng.`, error);
    return null;
  } finally {
    onLoaded();
  }
}

/** Kit and doll, from cache after the first call. `onProgress` gets 0..1 as the files arrive. */
export async function loadModels(level: Level, onProgress?: (done: number) => void): Promise<Models> {
  let loaded = 0;
  const tick = () => onProgress?.(++loaded / 2);
  onProgress?.(0);
  if (kitScene) kitScene.then(tick); else kitScene = parse(URLS.kit, readKit, tick);
  if (dollScene) dollScene.then(tick); else dollScene = parse(URLS.doll, readDoll, tick);
  const [kit, doll] = await Promise.all([kitScene, dollScene]);
  return { kit: kit ?? fallbackKit(level), doll: doll ?? cachedFallbackDoll() };
}

let fallback: DollMesh | null = null;
const cachedFallbackDoll = () => (fallback ??= fallbackDoll());
