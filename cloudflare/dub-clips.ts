// Lồng Tiếng clips prepared ahead of a room ("Chuẩn bị video"), kept per account.
// They live apart from room files (`dub/`, removed after 24 hours). An account may keep as many
// as fit under the shared storage cap. A clip goes 2 days after it was last played in a room,
// or 30 days after it was saved if nobody played it. A room gets its own
// copy of the video, so recordings never land next to a saved clip.
import { FILE_KEY, isMusicOf, musicKeyOf, normalizePack } from "../src/games/long-tieng/logic/pack";
import type { DubPack } from "../src/games/long-tieng/logic/types";
import { looksLikeMp3, MAX_MUSIC_BYTES, randomId, readBody, roomVideoKey, serveFile, STORAGE_CAP_BYTES, STORAGE_FULL, storedBytes, type DubBucket } from "./dub-storage";

const DAY = 24 * 60 * 60 * 1000;
/** A clip nobody has played yet. */
export const CLIP_KEEP_MS = 30 * DAY;
/** After a room last used it. */
export const PLAYED_KEEP_MS = 2 * DAY;
const PLACEHOLDER = "dub/0000000000/000000000000000000000000/video.mp4";
const CLIP_ID = /^[a-z0-9]{12}$/;

export type ClipsEnv = {
  DUB_FILES?: DubBucket;
  /** The signed-in username from the account cookie, or null. */
  whoami: (request: Request) => Promise<string | null>;
  released: () => Promise<boolean>;
};
type Stored = { id: string; title: string; ext: string; savedAt: number; playedAt: number | null; music?: boolean; thumb?: boolean;
  /** The account that saved it, shown to the admin under "Tài nguyên". Clips saved before this have none. */
  owner?: string;
  pack: Omit<DubPack, "video"> & { video: { duration: number; width: number; height: number } } };
export type ClipSummary = {
  id: string; title: string; duration: number; lines: number; roles: number; roleNames: string[];
  savedAt: number; played: boolean; expiresAt: number; music: boolean;
  /** Public address of a small picture from the clip, so everyone in a room can see the card. */
  thumb: string | null;
};
/** A clip's picture is at most this big (a 320 px wide JPEG is about 20 KB). */
export const MAX_THUMB_BYTES = 200 * 1024;
const FOLDER = /^clips\/([0-9a-f]{20})\/$/;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, message: string) => json({ message }, status);

export async function folder(username: string) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(username)));
  return "clips/" + Array.from(hash.slice(0, 10), b => b.toString(16).padStart(2, "0")).join("") + "/";
}
function newId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => alphabet[b % alphabet.length]).join("");
}
const title = (value: unknown) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 60) : "";

/** A pack sent from the browser, checked the same way as in a room. */
function cleanPack(raw: unknown): DubPack | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as { video?: unknown };
  if (!p.video || typeof p.video !== "object") return null;
  const pack = normalizePack({ ...p, video: { ...(p.video as object), key: PLACEHOLDER } });
  return pack?.video && pack.lines.length ? pack : null;
}
const expiry = (s: Pick<Stored, "savedAt" | "playedAt">) => s.playedAt !== null ? s.playedAt + PLAYED_KEEP_MS : s.savedAt + CLIP_KEEP_MS;
/** Where anyone can load a clip's picture: the folder hash and the clip id are not guessable. */
export const thumbPath = (base: string, id: string) => `/api/dub/thumb/${FOLDER.exec(base)?.[1]}/${id}.jpg`;
const summary = (s: Stored, base: string): ClipSummary => ({
  id: s.id, title: s.title, duration: s.pack.video.duration, lines: s.pack.lines.length, roles: s.pack.roles.length,
  roleNames: s.pack.roles.filter(r => s.pack.lines.some(l => l.role === r.id)).map(r => r.name),
  savedAt: s.savedAt, played: s.playedAt !== null, expiresAt: expiry(s), music: !!s.music,
  thumb: s.thumb ? thumbPath(base, s.id) : null,
});
const looksLikeJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

async function readClip(bucket: DubBucket, base: string, id: string) {
  const object = await bucket.get(base + id + "/clip.json");
  if (!object) return null;
  try { return JSON.parse(await new Response(object.body).text()) as Stored; } catch { return null; }
}
const writeClip = (bucket: DubBucket, base: string, clip: Stored) =>
  bucket.put(base + clip.id + "/clip.json", new TextEncoder().encode(JSON.stringify(clip)), { httpMetadata: { contentType: "application/json" } });

async function listClips(bucket: DubBucket, base: string) {
  const page = await bucket.list({ prefix: base, limit: 100 });
  const ids = [...new Set(page.objects.filter(o => o.key.endsWith("/clip.json")).map(o => o.key.slice(base.length).split("/")[0]))];
  const clips = (await Promise.all(ids.map(id => readClip(bucket, base, id)))).filter((c): c is Stored => !!c);
  return clips.sort((a, b) => b.savedAt - a.savedAt);
}

declare const FixedLengthStream: (new (length: number) => TransformStream) | undefined;

/** Streams one R2 object into another, so a 95 MB clip never sits in the Worker's memory. */
async function copy(bucket: DubBucket, from: string, to: string) {
  const object = await bucket.get(from);
  if (!object) return false;
  const options = { httpMetadata: { contentType: object.httpMetadata?.contentType } };
  if (typeof FixedLengthStream === "undefined") {
    await bucket.put(to, new Uint8Array(await new Response(object.body).arrayBuffer()), options);
  } else {
    const sized = new FixedLengthStream(object.size);
    void object.body.pipeTo(sized.writable);
    await bucket.put(to, sized.readable, options);
  }
  return true;
}

/** Everything under /api/account/dub/clips. */
export async function dubClips(request: Request, env: ClipsEnv, now = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const rest = url.pathname.replace(/\/$/, "").slice("/api/account/dub/clips".length).split("/").filter(Boolean);
  const method = request.method;
  if (method !== "GET" && method !== "HEAD" && request.headers.get("Origin") !== url.origin) return fail(403, "Yêu cầu bị từ chối.");
  const username = await env.whoami(request);
  if (!username) return fail(401, "Bạn cần đăng nhập để lưu clip.");
  const bucket = env.DUB_FILES;
  if (!bucket) return fail(503, "Chỗ lưu video chưa được bật trên máy chủ.");
  const base = await folder(username);
  const [id, sub] = rest;
  if (id !== undefined && !CLIP_ID.test(id)) return fail(404, "Không tìm thấy clip.");

  if (!id) {
    if (method === "GET") return json({ clips: (await listClips(bucket, base)).map(c => summary(c, base)) });
    if (method !== "POST") return fail(405, "Không hỗ trợ.");
    if (!(await env.released())) return fail(403, "Game đang tắt nên chưa lưu được clip.");
    const body = await request.json().catch(() => null) as { title?: unknown; pack?: { video?: { key?: unknown; music?: unknown } } } | null;
    const pack = cleanPack(body?.pack);
    const source = body?.pack?.video?.key;
    if (!pack || typeof source !== "string" || !FILE_KEY.test(source) || !source.includes("/video.")) return fail(400, "Clip chưa hợp lệ.");
    const size = (await bucket.head(source))?.size;
    if (size === undefined) return fail(404, "Video tạm đã bị xoá, bạn tải lại video nhé.");
    if ((await storedBytes(bucket)) + size > STORAGE_CAP_BYTES) return fail(507, STORAGE_FULL);
    const clipId = newId();
    const ext = source.endsWith(".webm") ? "webm" : "mp4";
    if (!(await copy(bucket, source, base + clipId + "/video." + ext))) return fail(404, "Video tạm đã bị xoá, bạn tải lại video nhé.");
    // The background music travels with the clip when the host added one.
    const sent = body?.pack?.video?.music;
    const music = typeof sent === "string" && isMusicOf(sent, source) && await copy(bucket, sent, base + clipId + "/music.mp3");
    const clip: Stored = { id: clipId, title: title(body?.title) || "Clip chưa đặt tên", ext, savedAt: now, playedAt: null, owner: username, ...(music && { music: true }), pack: { ...pack, video: { duration: pack.video!.duration, width: pack.video!.width, height: pack.video!.height } } };
    await writeClip(bucket, base, clip);
    return json({ clip: summary(clip, base) });
  }

  const clip = await readClip(bucket, base, id);
  if (!clip) return fail(404, "Không tìm thấy clip.");
  if (sub === "video") {
    if (method !== "GET" && method !== "HEAD") return fail(405, "Không hỗ trợ.");
    return serveFile(request, bucket, base + id + "/video." + clip.ext);
  }
  if (sub === "music") {
    const key = base + id + "/music.mp3";
    if (method === "GET" || method === "HEAD") return clip.music ? serveFile(request, bucket, key) : fail(404, "Clip chưa có nhạc nền.");
    if (method === "DELETE") {
      await bucket.delete(key);
      await writeClip(bucket, base, { ...clip, music: false });
      return json({ ok: true });
    }
    if (method !== "POST") return fail(405, "Không hỗ trợ.");
    if (!(await env.released())) return fail(403, "Game đang tắt nên chưa lưu được nhạc nền.");
    if ((request.headers.get("Content-Type") ?? "").split(";")[0].trim() !== "audio/mpeg") return fail(415, "Nhạc nền cần là file MP3.");
    const body = await readBody(request, MAX_MUSIC_BYTES);
    if (!body) return fail(413, "File nhạc quá lớn.");
    if (!looksLikeMp3(new Uint8Array(body))) return fail(415, "Nhạc nền cần là file MP3.");
    if ((await storedBytes(bucket)) + body.byteLength > STORAGE_CAP_BYTES) return fail(507, STORAGE_FULL);
    await bucket.put(key, body, { httpMetadata: { contentType: "audio/mpeg" } });
    await writeClip(bucket, base, { ...clip, music: true });
    return json({ ok: true });
  }
  if (sub === "thumb") {
    if (method !== "POST") return fail(405, "Không hỗ trợ.");
    if ((request.headers.get("Content-Type") ?? "").split(";")[0].trim() !== "image/jpeg") return fail(415, "Ảnh cần là JPEG.");
    const body = await readBody(request, MAX_THUMB_BYTES);
    if (!body) return fail(413, "Ảnh quá lớn.");
    if (!looksLikeJpeg(new Uint8Array(body))) return fail(415, "Ảnh cần là JPEG.");
    await bucket.put(base + id + "/thumb.jpg", body, { httpMetadata: { contentType: "image/jpeg" } });
    await writeClip(bucket, base, { ...clip, thumb: true });
    return json({ thumb: thumbPath(base, id) });
  }
  if (sub === "use") {
    if (method !== "POST") return fail(405, "Không hỗ trợ.");
    if (!(await env.released())) return fail(403, "Game đang tắt nên chưa dùng được clip.");
    const size = (await bucket.head(base + id + "/video." + clip.ext))?.size ?? 0;
    if ((await storedBytes(bucket)) + size > STORAGE_CAP_BYTES) return fail(507, STORAGE_FULL);
    const key = roomVideoKey(now, clip.ext);
    if (!(await copy(bucket, base + id + "/video." + clip.ext, key))) return fail(404, "Video của clip đã bị xoá.");
    const musicKey = musicKeyOf(key, randomId(6));
    const music = clip.music && await copy(bucket, base + id + "/music.mp3", musicKey);
    await writeClip(bucket, base, { ...clip, playedAt: now });
    return json({ pack: { ...clip.pack, video: { key, ...clip.pack.video, ...(music && { music: musicKey }) } } satisfies DubPack });
  }
  if (sub !== undefined) return fail(404, "Không tìm thấy.");
  if (method === "GET") return json({ clip: summary(clip, base), pack: clip.pack });
  if (method === "PUT") {
    const body = await request.json().catch(() => null) as { title?: unknown; pack?: unknown } | null;
    const pack = cleanPack(body?.pack && typeof body.pack === "object" ? { ...body.pack, video: clip.pack.video } : null);
    if (!pack) return fail(400, "Clip chưa hợp lệ.");
    const next: Stored = { ...clip, title: title(body?.title) || clip.title, savedAt: now, pack: { ...pack, video: clip.pack.video } };
    await writeClip(bucket, base, next);
    return json({ clip: summary(next, base) });
  }
  if (method === "DELETE") {
    await bucket.delete([base + id + "/clip.json", base + id + "/video." + clip.ext, ...(clip.music ? [base + id + "/music.mp3"] : []), ...(clip.thumb ? [base + id + "/thumb.jpg"] : [])]);
    return json({ ok: true });
  }
  return fail(405, "Không hỗ trợ.");
}

/** Part of the hourly cron: removes clips 2 days after their last play, or 30 days unplayed. */
export async function sweepClips(bucket: DubBucket | undefined, now = Date.now()) {
  if (!bucket) return 0;
  let cursor: string | undefined;
  const stale: string[] = [];
  const all: string[] = [];
  const check: string[] = [];
  do {
    const page = await bucket.list({ prefix: "clips/", cursor, limit: 1000 });
    for (const o of page.objects) {
      all.push(o.key);
      if (!o.key.endsWith("/clip.json")) continue;
      // clip.json is rewritten on every save and play, so its age bounds both deadlines.
      const age = now - new Date(o.uploaded).getTime();
      if (age > CLIP_KEEP_MS) stale.push(o.key.slice(0, -"clip.json".length));
      else if (age > PLAYED_KEEP_MS) check.push(o.key);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  for (const key of check) {
    const object = await bucket.get(key);
    const clip = object ? await new Response(object.body).json().catch(() => null) as Stored | null : null;
    if (clip && expiry(clip) < now) stale.push(key.slice(0, -"clip.json".length));
  }
  const doomed = all.filter(key => stale.some(prefix => key.startsWith(prefix)));
  for (let i = 0; i < doomed.length; i += 1000) await bucket.delete(doomed.slice(i, i + 1000));
  return stale.length;
}
