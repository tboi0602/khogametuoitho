import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

const CACHE_NAME = "mist-herd-models-v1";
const MODEL_URLS = [
  "/games/mist-herd/fawn.glb",
  "/games/mist-herd/fawn-far.glb",
  "/games/mist-herd/hunter.glb",
] as const;

// In-memory cache keeps rematch/re-entry instant within the same tab.
const memoryCache = new Map<string, Promise<ArrayBuffer>>();

async function fetchModelBuffer(url: string): Promise<ArrayBuffer> {
  const canUseCacheApi =
    typeof window !== "undefined" &&
    "caches" in window &&
    typeof caches?.open === "function";

  if (canUseCacheApi) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        return await cached.arrayBuffer();
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      // Clone before reading so Cache Storage stores a clean copy without errors.
      try {
        await cache.put(url, response.clone());
      } catch {
        /* Quota exceeded or opaque storage — fall back silently */
      }
      return await response.arrayBuffer();
    } catch {
      /* Cache API unavailable or blocked — fall back to standard fetch */
    }
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return await response.arrayBuffer();
}

function getBuffer(url: string): Promise<ArrayBuffer> {
  let pending = memoryCache.get(url);
  if (!pending) {
    pending = fetchModelBuffer(url).catch((err) => {
      memoryCache.delete(url);
      throw err;
    });
    memoryCache.set(url, pending);
  }
  return pending;
}

export type LoadProgress = {
  loaded: number;
  total: number;
  percent: number;
  stage: string;
  done: boolean;
};

export type LoadedMistHerdModels = {
  fawn: GLTF | null;
  fawnFar: GLTF | null;
  hunter: GLTF | null;
};

// Preloads and parses all 3 GLB models using RAM + Browser Cache Storage.
export async function preloadMistHerdModels(
  onProgress?: (p: LoadProgress) => void,
): Promise<LoadedMistHerdModels> {
  const total = MODEL_URLS.length;
  let loaded = 0;
  const loader = new GLTFLoader();

  const report = (stage: string, done = false) => {
    onProgress?.({
      loaded,
      total,
      percent: done ? 100 : Math.min(92, Math.round((loaded / total) * 85)),
      stage,
      done,
    });
  };

  report("Đang tải mô hình 3D…");

  const parseOne = async (url: string): Promise<GLTF | null> => {
    try {
      const buf = await getBuffer(url);
      // Slice creates an independent ArrayBuffer view for safe parallel GLTF parsing.
      const gltf = await loader.parseAsync(buf.slice(0), "");
      loaded++;
      report(`Đang tải mô hình 3D (${loaded}/${total})…`);
      return gltf;
    } catch (error) {
      loaded++;
      console.warn("Không tải được mô hình " + url + ", dùng mẫu dự phòng.", error);
      report(`Đang tải mô hình 3D (${loaded}/${total})…`);
      return null;
    }
  };

  const [fawn, fawnFar, hunter] = await Promise.all([
    parseOne(MODEL_URLS[0]),
    parseOne(MODEL_URLS[1]),
    parseOne(MODEL_URLS[2]),
  ]);

  return { fawn, fawnFar, hunter };
}
