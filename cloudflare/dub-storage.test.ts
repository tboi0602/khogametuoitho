import { describe, expect, it } from "vitest";
import { dubFiles, sweepDubFiles, type DubBucket, type DubEnv } from "./dub-storage";

function fakeBucket() {
  const files = new Map<string, { data: Uint8Array; type?: string; uploaded: Date }>();
  const bucket: DubBucket = {
    async put(key, value, options) { files.set(key, { data: new Uint8Array(value as ArrayBuffer), type: options?.httpMetadata?.contentType, uploaded: new Date(now) }); },
    async head(key) { const f = files.get(key); return f ? { size: f.data.length } : null; },
    async get(key, options) {
      const f = files.get(key);
      if (!f) return null;
      let offset = 0, length = f.data.length;
      const range = options?.range;
      if (range && "suffix" in range) { offset = f.data.length - range.suffix; length = range.suffix; }
      else if (range) { offset = range.offset; length = range.length ?? f.data.length - offset; }
      const slice = f.data.slice(offset, offset + length);
      return { body: new Response(slice).body!, size: f.data.length, httpMetadata: { contentType: f.type }, ...(range && { range: { offset, length: slice.length } }) };
    },
    async delete(keys) { for (const k of [keys].flat()) files.delete(k); },
    async list({ prefix }) { return { objects: [...files].filter(([k]) => k.startsWith(prefix)).map(([key, f]) => ({ key, uploaded: f.uploaded })), truncated: false }; },
  };
  return { bucket, files };
}
let now = Date.UTC(2026, 11, 28, 1, 0, 0);
const open = async () => ({ "long-tieng": ["online-2", "online-3"] });

function env(policy: () => Promise<unknown> = open): DubEnv & { files: ReturnType<typeof fakeBucket>["files"] } {
  const { bucket, files } = fakeBucket();
  const ai = { async run(model: string, input: unknown) {
    if (model.includes("whisper")) return { transcription_info: { language: "en" }, segments: [{ start: 0.5, end: 2, text: " Hello there ", words: [] }] };
    return { translated_text: "[vi] " + (input as { text: string }).text };
  } };
  return { DUB_FILES: bucket, AI: ai, policy, files };
}
const post = (path: string, body: BodyInit, type: string) => new Request("https://site" + path, { method: "POST", body, headers: { "Content-Type": type } });

describe("dub storage", () => {
  it("stores a clip under a key the server makes and serves byte ranges", async () => {
    const e = env();
    const res = await dubFiles(post("/api/dub/video", new Uint8Array([1, 2, 3, 4, 5, 6]), "video/mp4"), e, now);
    const { key, aiAvailable } = await res.json() as { key: string; aiAvailable: boolean };
    expect(aiAvailable).toBe(true);
    expect(key).toMatch(/^dub\/2026122801\/[a-z0-9]{24}\/video\.mp4$/);
    const part = await dubFiles(new Request("https://site/api/dub/file/" + key, { headers: { Range: "bytes=2-3" } }), e);
    expect(part.status).toBe(206);
    expect(part.headers.get("Content-Range")).toBe("bytes 2-3/6");
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([3, 4]);
    const whole = await dubFiles(new Request("https://site/api/dub/file/" + key), e);
    expect(whole.headers.get("Content-Type")).toBe("video/mp4");
    expect((await whole.arrayBuffer()).byteLength).toBe(6);
  });
  it("keeps takes next to their clip and refuses unknown clips, types and paths", async () => {
    const e = env();
    const { key } = await (await dubFiles(post("/api/dub/video", new Uint8Array([1]), "video/webm"), e, now)).json() as { key: string };
    const take = await dubFiles(post(`/api/dub/take?video=${encodeURIComponent(key)}&line=l3&v=2`, new Uint8Array([9]), "audio/webm;codecs=opus"), e);
    expect((await take.json() as { key: string }).key).toBe(key.replace("video.webm", "take-l3-2.webm"));
    const missing = key.replace(/[a-z0-9]{24}/, "z".repeat(24));
    expect((await dubFiles(post(`/api/dub/take?video=${missing}&line=l3&v=1`, new Uint8Array([9]), "audio/webm"), e)).status).toBe(404);
    expect((await dubFiles(post("/api/dub/video", new Uint8Array([1]), "text/html"), e)).status).toBe(415);
    expect((await dubFiles(new Request("https://site/api/dub/file/dub%2F..%2Fsecret"), e)).status).toBe(404);
  });
  it("takes nothing while the game is switched off", async () => {
    const e = env(async () => ({}));
    expect((await dubFiles(post("/api/dub/video", new Uint8Array([1]), "video/mp4"), e)).status).toBe(403);
    expect((await dubFiles(post("/api/dub/transcribe", new Uint8Array([1]), "audio/wav"), e)).status).toBe(403);
  });
  it("transcribes and translates through Workers AI", async () => {
    const e = env();
    const heard = await (await dubFiles(post("/api/dub/transcribe", new Uint8Array([1, 2]), "audio/wav"), e)).json();
    expect(heard).toEqual({ language: "en", segments: [{ start: 0.5, end: 2, text: "Hello there", words: [] }] });
    const vi = await (await dubFiles(post("/api/dub/translate", JSON.stringify({ from: "en", lines: ["Hi", ""] }), "application/json"), e)).json();
    expect(vi).toEqual({ lines: ["[vi] Hi", ""] });
  });
  it("removes files older than 24 hours", async () => {
    const e = env();
    await dubFiles(post("/api/dub/video", new Uint8Array([1]), "video/mp4"), e, now);
    now += 23 * 3600_000;
    await dubFiles(post("/api/dub/video", new Uint8Array([1]), "video/mp4"), e, now);
    now += 2 * 3600_000;
    expect(await sweepDubFiles(e.DUB_FILES, now)).toBe(1);
    expect(e.files.size).toBe(1);
  });
});
