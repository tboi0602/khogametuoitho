import { describe, expect, it } from "vitest";
import { CLIP_KEEP_MS, dubClips, PLAYED_KEEP_MS, sweepClips } from "./dub-clips";
import { STORAGE_CAP_BYTES } from "./dub-storage";
import { dubFiles } from "./dub-storage";
import { fakeBucket } from "./dub-test-bucket";

const clock = { now: Date.UTC(2026, 11, 28, 5, 0, 0) };
const ORIGIN = "https://site";

function setup(user: string | null = "tai") {
  const { bucket, files } = fakeBucket(clock);
  const env = { DUB_FILES: bucket, whoami: async () => user, released: async () => true };
  const call = (path: string, method = "GET", body?: unknown) => dubClips(new Request(ORIGIN + "/api/account/dub/clips" + path, {
    method, headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
  }), env, clock.now);
  const upload = async () => {
    const response = await dubFiles(new Request(ORIGIN + "/api/dub/video", { method: "POST", body: new Uint8Array([1, 2, 3]), headers: { "Content-Type": "video/mp4" } }), { DUB_FILES: bucket, policy: async () => ({ "long-tieng": ["online-2"] }) }, clock.now);
    return (await response.json() as { key: string }).key;
  };
  const uploadMusic = async (video: string) => {
    const response = await dubFiles(new Request(ORIGIN + "/api/dub/music?video=" + encodeURIComponent(video), { method: "POST", body: new Uint8Array([0x49, 0x44, 0x33, 4]), headers: { "Content-Type": "audio/mpeg" } }), { DUB_FILES: bucket, policy: async () => ({ "long-tieng": ["online-2"] }) }, clock.now);
    return (await response.json() as { key: string }).key;
  };
  const raw = (path: string, method: string, body: Uint8Array<ArrayBuffer>, type: string) => dubClips(new Request(ORIGIN + "/api/account/dub/clips" + path, {
    method, headers: { Origin: ORIGIN, "Content-Type": type }, body,
  }), env, clock.now);
  return { call, raw, upload, uploadMusic, files, env };
}
const pack = (key: string) => ({
  video: { key, duration: 20, width: 1280, height: 720 }, language: "en",
  roles: [{ id: "r1", name: "Cáo" }], lines: [{ id: "l1", start: 1, end: 2, text: "Hi", vi: "Chào", role: "r1" }],
});

describe("prepared clips", () => {
  it("adds, serves and removes background music on a saved clip, MP3 only", async () => {
    const { call, raw, upload, files } = setup();
    const key = await upload();
    const { clip } = await (await call("", "POST", { title: "Chưa có nhạc", pack: pack(key) })).json() as { clip: { id: string; music: boolean } };
    expect(clip.music).toBe(false);
    expect((await raw("/" + clip.id + "/music", "POST", new Uint8Array([1, 2, 3]), "audio/mpeg")).status).toBe(415);
    expect((await raw("/" + clip.id + "/music", "POST", new Uint8Array([0xff, 0xfb, 0x90, 0]), "audio/mpeg")).status).toBe(200);
    expect((await (await call("")).json() as { clips: { music: boolean }[] }).clips[0].music).toBe(true);
    expect((await call("/" + clip.id + "/music")).status).toBe(200);
    expect((await call("/" + clip.id + "/music", "DELETE")).status).toBe(200);
    expect([...files.keys()].some(k => k.endsWith("/music.mp3"))).toBe(false);
    expect((await call("/" + clip.id + "/music")).status).toBe(404);
  });
  it("keeps the background music with the clip and hands it to the room", async () => {
    const { call, upload, uploadMusic, files } = setup();
    const key = await upload();
    const music = await uploadMusic(key);
    expect(music).toMatch(new RegExp("^" + key.replace(/video\.mp4$/, "") + "music-[a-z0-9]{6}\\.mp3$"));
    const { clip } = await (await call("", "POST", { title: "Có nhạc", pack: { ...pack(key), video: { ...pack(key).video, music } } })).json() as { clip: { id: string; music: boolean } };
    expect(clip.music).toBe(true);
    expect(files.has(`clips/${[...files.keys()].find(k => k.endsWith("/clip.json"))!.split("/")[1]}/${clip.id}/music.mp3`)).toBe(true);
    const used = await (await call("/" + clip.id + "/use", "POST")).json() as { pack: { video: { key: string; music?: string } } };
    expect(used.pack.video.music).toMatch(new RegExp("^" + used.pack.video.key.replace(/video\.mp4$/, "") + "music-[a-z0-9]{6}\\.mp3$"));
    expect(files.has(used.pack.video.music!)).toBe(true);
    expect((await call("/" + clip.id, "DELETE")).status).toBe(200);
    expect([...files.keys()].filter(k => k.startsWith("clips/"))).toHaveLength(0);
  });

  it("saves a clip apart from room files, lists it and lets the owner edit it", async () => {
    const { call, upload, files } = setup();
    const key = await upload();
    const saved = await call("", "POST", { title: "Cảnh kho báu", pack: pack(key) });
    const { clip } = await saved.json() as { clip: { id: string; title: string; expiresAt: number } };
    expect(clip).toMatchObject({ title: "Cảnh kho báu", expiresAt: clock.now + CLIP_KEEP_MS });
    expect([...files.keys()].filter(k => k.startsWith("clips/"))).toHaveLength(2);
    const changed = { ...pack(key), lines: [{ id: "l1", start: 1, end: 3, text: "Hi", vi: "Xin chào", role: "r1" }] };
    expect((await call("/" + clip.id, "PUT", { title: "Kho báu", pack: changed })).status).toBe(200);
    const read = await (await call("/" + clip.id)).json() as { clip: { title: string }; pack: { lines: { vi: string }[] } };
    expect(read.clip.title).toBe("Kho báu");
    expect(read.pack.lines[0].vi).toBe("Xin chào");
    const list = await (await call("")).json() as { clips: unknown[] };
    expect(list).toMatchObject({ clips: [{ id: clip.id, lines: 1 }] });
    const video = await call(`/${clip.id}/video`);
    expect([...new Uint8Array(await video.arrayBuffer())]).toEqual([1, 2, 3]);
  });
  it("gives a room its own copy of the video", async () => {
    const { call, upload, files } = setup();
    const { clip } = await (await call("", "POST", { title: "A", pack: pack(await upload()) })).json() as { clip: { id: string } };
    const used = await (await call(`/${clip.id}/use`, "POST")).json() as { pack: { video: { key: string } } };
    expect(used.pack.video.key).toMatch(/^dub\/\d{10}\/[a-z0-9]{24}\/video\.mp4$/);
    expect(files.has(used.pack.video.key)).toBe(true);
  });
  it("has no per-account limit, stops at the shared storage cap, keeps clips private and refuses other sites", async () => {
    const owner = setup();
    for (let i = 0; i < 5; i++) expect((await owner.call("", "POST", { title: "c" + i, pack: pack(await owner.upload()) })).status).toBe(200);
    const key = await owner.upload();
    const head = owner.env.DUB_FILES.head.bind(owner.env.DUB_FILES);
    owner.env.DUB_FILES.head = async k => k === key ? { size: STORAGE_CAP_BYTES } : head(k);
    const full = await owner.call("", "POST", { title: "extra", pack: pack(key) });
    expect(full.status).toBe(507);
    expect((await full.json() as { message: string }).message).toContain("đầy");
    expect((await setup(null).call("")).status).toBe(401);
    const other = await dubClips(new Request(ORIGIN + "/api/account/dub/clips", { method: "POST", headers: { Origin: "https://evil" }, body: "{}" }), owner.env);
    expect(other.status).toBe(403);
  });
  it("removes a clip 2 days after it was played, and an unplayed clip after 30 days", async () => {
    const { call, upload, env, files } = setup();
    const played = (await (await call("", "POST", { title: "played", pack: pack(await upload()) })).json() as { clip: { id: string } }).clip.id;
    const idle = (await (await call("", "POST", { title: "idle", pack: pack(await upload()) })).json() as { clip: { id: string } }).clip.id;
    clock.now += 5 * 24 * 3600_000;
    await call(`/${played}/use`, "POST");
    const listed = await (await call("")).json() as { clips: { id: string; played: boolean; expiresAt: number }[] };
    expect(listed.clips.find(c => c.id === played)).toMatchObject({ played: true, expiresAt: clock.now + PLAYED_KEEP_MS });
    clock.now += PLAYED_KEEP_MS - 1000;
    expect(await sweepClips(env.DUB_FILES, clock.now)).toBe(0);
    clock.now += 2000;
    expect(await sweepClips(env.DUB_FILES, clock.now)).toBe(1);
    expect([...files.keys()].some(k => k.includes(played))).toBe(false);
    expect([...files.keys()].some(k => k.includes(idle))).toBe(true);
    clock.now += CLIP_KEEP_MS;
    expect(await sweepClips(env.DUB_FILES, clock.now)).toBe(1);
    expect([...files.keys()].some(k => k.startsWith("clips/"))).toBe(false);
  });
  it("keeps a JPEG picture per clip that anyone can load, and removes it with the clip", async () => {
    const { call, raw, upload, files, env } = setup();
    const key = await upload();
    const { clip } = await (await call("", "POST", { title: "Ảnh", pack: pack(key) })).json() as { clip: { id: string; thumb: string | null; roleNames: string[] } };
    expect(clip.thumb).toBeNull();
    expect(clip.roleNames).toEqual(["Cáo"]);
    expect((await raw("/" + clip.id + "/thumb", "POST", new Uint8Array([1, 2, 3]), "image/jpeg")).status).toBe(415);
    expect((await raw("/" + clip.id + "/thumb", "POST", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/png")).status).toBe(415);
    const saved = await (await raw("/" + clip.id + "/thumb", "POST", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).json() as { thumb: string };
    expect(saved.thumb).toMatch(/^\/api\/dub\/thumb\/[0-9a-f]{20}\/[a-z0-9]{12}\.jpg$/);
    expect((await (await call("")).json() as { clips: { thumb: string }[] }).clips[0].thumb).toBe(saved.thumb);
    // No sign-in needed: a guest in the room loads it.
    const shown = await dubFiles(new Request(ORIGIN + saved.thumb), { DUB_FILES: env.DUB_FILES, policy: async () => ({}) }, clock.now);
    expect(shown.status).toBe(200);
    expect(shown.headers.get("Content-Type")).toBe("image/jpeg");
    expect((await dubFiles(new Request(ORIGIN + saved.thumb.replace(/[a-z0-9]{12}\.jpg$/, "aaaaaaaaaaaa.jpg")), { DUB_FILES: env.DUB_FILES, policy: async () => ({}) }, clock.now)).status).toBe(404);
    expect((await call("/" + clip.id, "DELETE")).status).toBe(200);
    expect([...files.keys()].some(k => k.endsWith("/thumb.jpg"))).toBe(false);
  });
});
