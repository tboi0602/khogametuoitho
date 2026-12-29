import { expect, it } from "vitest";
import { accounts } from "./accounts";
import { accountsEnv } from "./accounts-test-env";
import { settingsResources, type Resources } from "./dub-admin";
import { dubClips } from "./dub-clips";
import { dubFiles } from "./dub-storage";
import { fakeBucket } from "./dub-test-bucket";

const ORIGIN = "https://site";
const clock = { now: Date.UTC(2026, 11, 29, 5, 0, 0) };

async function call(env: ReturnType<typeof accountsEnv>, path: string, body: unknown) {
  const response = await accounts(new Request(ORIGIN + path, { method: "POST", headers: { Origin: ORIGIN }, body: JSON.stringify(body) }), env);
  expect(response.status).toBe(200);
  return response.headers.get("Set-Cookie")!.split(";")[0];
}

async function setup() {
  const { bucket, files } = fakeBucket(clock);
  const env = { ...accountsEnv({ ADMINNAME: "chu_kho", PASSWORDADMIN: "mat-khau-dai" }), DUB_FILES: bucket };
  const admin = await call(env, "/api/account/login", { username: "chu_kho", password: "mat-khau-dai" });
  const player = await call(env, "/api/account/register", { username: "nguoi_choi", password: "mat-khau-dai", name: "Người chơi" });
  const policy = async () => ({ "long-tieng": ["online-2"] });
  const upload = async () => (await (await dubFiles(new Request(ORIGIN + "/api/dub/video", { method: "POST", body: new Uint8Array([1, 2, 3]), headers: { "Content-Type": "video/mp4" } }), { DUB_FILES: bucket, policy }, clock.now)).json() as { key: string }).key;
  const take = (video: string) => dubFiles(new Request(ORIGIN + `/api/dub/take?video=${encodeURIComponent(video)}&line=l1&v=1`, { method: "POST", body: new Uint8Array([4, 5]), headers: { "Content-Type": "audio/ogg" } }), { DUB_FILES: bucket, policy }, clock.now);
  const saveClip = async (key: string) => (await (await dubClips(new Request(ORIGIN + "/api/account/dub/clips", {
    method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Doraemon", pack: { video: { key, duration: 20, width: 1280, height: 720 }, language: "en", roles: [{ id: "r1", name: "Nobita" }, { id: "r2", name: "Không nói" }], lines: [{ id: "l1", start: 1, end: 2, text: "Hi", vi: "Chào", role: "r1" }] } }),
  }), { DUB_FILES: bucket, whoami: async () => "nguoi_choi", released: async () => true }, clock.now)).json() as { clip: { id: string } }).clip.id;
  const ask = (body: unknown, cookie = admin, origin = ORIGIN) => settingsResources(new Request(ORIGIN + "/api/account/settings/resources", {
    method: "POST", headers: { Origin: origin, Cookie: cookie }, body: JSON.stringify(body),
  }), env);
  return { env, files, admin, player, upload, take, saveClip, ask };
}

it("shows the admin every clip, room and stray file, with owners and sizes", async () => {
  const { files, player, upload, take, saveClip, ask } = await setup();
  const room = await upload();
  await take(room);
  const clipId = await saveClip(await upload());
  files.set("notes/old.txt", { data: new Uint8Array(10), uploaded: new Date(clock.now) });
  expect((await ask({ action: "list" }, player)).status).toBe(403);
  expect((await ask({ action: "list" }, "")).status).toBe(401);
  expect((await ask({ action: "list" }, undefined, "https://evil")).status).toBe(403);
  const { resources } = await (await ask({ action: "list" })).json() as { resources: Resources };
  expect(resources.used).toBe([...files.values()].reduce((sum, f) => sum + f.data.length, 0));
  expect(resources.clips).toHaveLength(1);
  expect(resources.clips[0]).toMatchObject({ id: clipId, title: "Doraemon", owner: "nguoi_choi", lines: 1, roles: ["Nobita"], files: 2 });
  expect(resources.rooms).toHaveLength(2);
  expect(resources.rooms.find(r => r.prefix === room.replace(/video\.mp4$/, ""))).toMatchObject({ files: 2, takes: 1, video: room });
  expect(resources.others).toEqual([{ key: "notes/old.txt", bytes: 10, uploadedAt: clock.now }]);
});

it("lets the admin delete whole clips, rooms or single files, and nothing else", async () => {
  const { files, player, upload, take, saveClip, ask } = await setup();
  const room = await upload();
  await take(room);
  await saveClip(await upload());
  files.set("notes/old.txt", { data: new Uint8Array(10), uploaded: new Date(clock.now) });
  const clipPrefix = [...files.keys()].find(k => k.endsWith("/clip.json"))!.replace(/clip\.json$/, "");
  const roomPrefix = room.replace(/video\.mp4$/, "");
  expect((await ask({ action: "delete", targets: [roomPrefix] }, player)).status).toBe(403);
  expect((await ask({ action: "delete", targets: ["dub/"] })).status).toBe(400);
  expect((await ask({ action: "delete", targets: ["clips/"] })).status).toBe(400);
  expect((await ask({ action: "delete", targets: [] })).status).toBe(400);
  const done = await (await ask({ action: "delete", targets: [roomPrefix, clipPrefix, "notes/old.txt"] })).json() as { removed: number; resources: Resources };
  expect(done.removed).toBe(5);
  expect([...files.keys()].some(k => k.startsWith(roomPrefix) || k.startsWith(clipPrefix) || k === "notes/old.txt")).toBe(false);
  expect(done.resources.clips).toHaveLength(0);
  expect(done.resources.rooms).toHaveLength(1);
});

it("gives the Cloudflare usage only to the admin", async () => {
  const { player, ask } = await setup();
  expect((await ask({ action: "usage" }, player)).status).toBe(403);
  const { usage } = await (await ask({ action: "usage" })).json() as { usage: { configured: boolean; items: unknown[] } };
  // The test Worker has no Analytics token, so every figure says so instead of calling Cloudflare.
  expect(usage.configured).toBe(false);
  expect(usage.items.length).toBeGreaterThan(5);
});
