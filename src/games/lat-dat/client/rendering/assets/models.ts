import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { fallbackDoll, readDoll, type DollMesh } from "../characters/doll/doll-mesh";
import { MODEL_VERSION } from "./model-version";

let doll: Promise<DollMesh> | undefined;

/** The lobby and all matches share the same character mesh, including the local fallback. */
export function loadDollMesh() {
  return (doll ??= load().catch((error) => {
    doll = undefined;
    throw error;
  }));
}

async function load() {
  const url = `/games/lat-dat/models/doll.glb?v=${MODEL_VERSION}`;
  try {
    // A stalled request should eventually use the same local sculpt as a missing asset.
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(await response.arrayBuffer(), "");
    const mesh = readDoll(gltf.scene);
    if (mesh) return mesh;
    console.warn(`Lật Đật: ${url} thiếu chi tiết, dùng hình dự phòng.`);
  } catch (error) {
    console.warn(`Lật Đật: không tải được ${url}, dùng hình dự phòng.`, error);
  }
  return fallbackDoll();
}
