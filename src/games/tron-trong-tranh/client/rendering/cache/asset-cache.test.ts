import { afterEach, expect, it, vi } from "vitest";
import {
  clearMemoryAssetCache,
  fetchCachedArrayBuffer,
  fetchCachedBlob,
} from "./asset-cache";

afterEach(() => {
  clearMemoryAssetCache();
  vi.unstubAllGlobals();
});

it("caches binary assets in memory and persistent CacheStorage across reads", async () => {
  const store = new Map<string, Response>();
  const mockCache = {
    match: vi.fn(async (url: string) => store.get(url)?.clone()),
    put: vi.fn(async (url: string, res: Response) => {
      store.set(url, res);
    }),
  };
  const fetchMock = vi.fn(
    async () => new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("caches", {
    open: vi.fn(async () => mockCache),
    keys: vi.fn(async () => ["tron-trong-tranh-assets-v0"]),
    delete: vi.fn(async () => true),
  });

  const first = await fetchCachedArrayBuffer("/games/tron-trong-tranh/models/mansion/vase.glb");
  expect(first?.byteLength).toBe(4);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  // Second call hits in-memory cache immediately
  const second = await fetchCachedArrayBuffer("/games/tron-trong-tranh/models/mansion/vase.glb");
  expect(second).toBe(first);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  // Simulate full page reload by clearing memory cache: reads straight from CacheStorage!
  clearMemoryAssetCache();
  const afterReload = await fetchCachedBlob("/games/tron-trong-tranh/models/mansion/vase.glb");
  expect(afterReload?.size).toBe(4);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
