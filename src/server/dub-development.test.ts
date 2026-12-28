import { mkdtemp, rm, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { dubFiles, KEEP_MS } from "../../cloudflare/dub-storage";
import { testPolicy } from "../core/release/policy";
import { localDubBucket } from "./dub-development";

let directory: string;
beforeEach(async () => { directory = await mkdtemp(join(tmpdir(), "dub-dev-")); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

// Fresh bucket instances simulate the editor and another player fetching
// through different route module instances on the same development server.
function request(path: string, init?: RequestInit) {
  return dubFiles(new Request("http://localhost/api/dub/" + path, init), {
    DUB_FILES: localDubBucket(directory), policy: async () => testPolicy,
  });
}

it("accepts slash-terminated uploads and streams video ranges and recorded lines to guests", async () => {
  const res = await request("video/", {
    method: "POST", body: new Uint8Array([1, 2, 3, 4, 5]), headers: { "Content-Type": "video/webm" },
  });
  expect(res.status).toBe(200);
  const clip = await res.json();
  expect(clip.aiAvailable).toBe(false);
  const part = await request("file/" + clip.key, { headers: { Range: "bytes=2-3" } });
  expect(part.status).toBe(206);
  expect(part.headers.get("content-range")).toBe("bytes 2-3/5");
  expect(part.headers.get("content-type")).toBe("video/webm");
  expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([3, 4]);
  const take = await request("take/?video=" + encodeURIComponent(clip.key) + "&line=l1&v=1", {
    method: "POST", body: new Uint8Array([7, 8]), headers: { "Content-Type": "audio/webm;codecs=opus" },
  });
  expect(take.status).toBe(200);
  const audio = await request("file/" + (await take.json()).key);
  expect(audio.headers.get("content-type")).toBe("audio/webm");
  expect([...new Uint8Array(await audio.arrayBuffer())]).toEqual([7, 8]);
});

it("rejects expired clips on read and clears old media on the next upload", async () => {
  const post = () => request("video/", {
    method: "POST", body: new Uint8Array([1]), headers: { "Content-Type": "video/mp4" },
  });
  const first = (await (await post()).json()).key;
  const second = (await (await post()).json()).key;
  const expired = new Date(Date.now() - KEEP_MS - 1000);
  for (const key of [first, second]) await utimes(join(directory, key.replaceAll("/", "_")), expired, expired);
  expect((await request("file/" + first)).status).toBe(404);
  const current = (await (await post()).json()).key;
  const files = await localDubBucket(directory).list({ prefix: "dub/" });
  expect(files.objects.map(item => item.key)).toEqual([current]);
});
