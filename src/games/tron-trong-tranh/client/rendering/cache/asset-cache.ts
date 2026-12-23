import * as T from "three";

const CACHE_PREFIX = "tron-trong-tranh-assets-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;

const bufferCache = new Map<string, ArrayBuffer>();
const blobCache = new Map<string, Blob>();
const inflightBuffers = new Map<string, Promise<ArrayBuffer | null>>();
const inflightBlobs = new Map<string, Promise<Blob | null>>();

let cachePromise: Promise<Cache | null> | null = null;

function openPersistentCache(): Promise<Cache | null> {
  if (typeof caches === "undefined") return Promise.resolve(null);
  if (!cachePromise) {
    cachePromise = caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        try {
          const names = await caches.keys();
          await Promise.all(
            names
              .filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME)
              .map((n) => caches.delete(n)),
          );
        } catch {
          /* Ignore cleanup failures in restricted contexts. */
        }
        return cache;
      })
      .catch(() => null);
  }
  return cachePromise;
}

async function fetchWithPersistentCache(url: string): Promise<Response | null> {
  const cache = await openPersistentCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit && hit.ok) return hit;
    } catch {
      /* Ignore cache lookup failure and fall through to network. */
    }
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    if (cache) {
      // Store a clean clone persistently so reloads & later rounds read from disk at ~0 ms
      void cache.put(url, res.clone()).catch(() => undefined);
    }
    return res;
  } catch {
    return null;
  }
}

/**
 * Fetches a binary asset (e.g. GLB model) with two-tier browser caching:
 * 1. In-memory session cache (instant across rounds / map replays)
 * 2. Persistent Web CacheStorage (survives page reloads & restarts)
 */
export function fetchCachedArrayBuffer(url: string): Promise<ArrayBuffer | null> {
  const hit = bufferCache.get(url);
  if (hit) return Promise.resolve(hit);
  const pending = inflightBuffers.get(url);
  if (pending) return pending;

  const task = (async () => {
    const res = await fetchWithPersistentCache(url);
    if (!res) return null;
    const buf = await res.arrayBuffer();
    if (bufferCache.size > 96) {
      const oldest = bufferCache.keys().next().value;
      if (oldest) bufferCache.delete(oldest);
    }
    bufferCache.set(url, buf);
    return buf;
  })().finally(() => {
    inflightBuffers.delete(url);
  });

  inflightBuffers.set(url, task);
  return task;
}

/**
 * Fetches a WebP texture Blob with two-tier browser caching (memory + CacheStorage).
 */
export function fetchCachedBlob(url: string): Promise<Blob | null> {
  const hit = blobCache.get(url);
  if (hit) return Promise.resolve(hit);
  const pending = inflightBlobs.get(url);
  if (pending) return pending;

  const task = (async () => {
    const res = await fetchWithPersistentCache(url);
    if (!res) return null;
    const blob = await res.blob();
    if (blobCache.size > 160) {
      const oldest = blobCache.keys().next().value;
      if (oldest) blobCache.delete(oldest);
    }
    blobCache.set(url, blob);
    return blob;
  })().finally(() => {
    inflightBlobs.delete(url);
  });

  inflightBlobs.set(url, task);
  return task;
}

/**
 * Decodes a cached WebP/PNG asset into a Three.js Texture off the main thread
 * via `createImageBitmap` (preventing main-thread image decode hitches), with
 * clean fallback to HTMLImageElement when createImageBitmap is unavailable.
 */
export async function fetchCachedTexture(url: string): Promise<T.Texture | null> {
  const blob = await fetchCachedBlob(url);
  if (!blob) return null;

  if (typeof createImageBitmap === "function") {
    try {
      // Pre-flip Y during off-thread decode and set tex.flipY = false so WebGL
      // uploads ImageBitmap directly without slow CPU unpack flipping.
      const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY" });
      const tex = new T.Texture(bitmap);
      tex.flipY = false;
      tex.needsUpdate = true;
      return tex;
    } catch {
      /* Fall back to HTMLImageElement below. */
    }
  }

  if (typeof Image === "undefined" || typeof URL === "undefined") return null;
  return new Promise<T.Texture | null>((resolve) => {
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const tex = new T.Texture(img);
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(null);
    };
    img.src = objUrl;
  });
}

/** Reset in-memory asset caches (used in tests). */
export function clearMemoryAssetCache() {
  bufferCache.clear();
  blobCache.clear();
  cachePromise = null;
}
