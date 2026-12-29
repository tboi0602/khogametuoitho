// Files and speech recognition for Lồng Tiếng. Clips and recorded lines live in R2, are uploaded
// through this Worker (no R2 keys in the browser), and are removed 24 hours after upload.
import { available } from "../src/core/release/policy";
import { FILE_KEY, musicKeyOf } from "../src/games/long-tieng/logic/pack";

type R2Body = { body: ReadableStream; size: number; httpMetadata?: { contentType?: string }; range?: { offset: number; length: number } };
type R2Listed = { key: string; uploaded: Date; size: number };
export type DubBucket = {
  put(key: string, value: ReadableStream | ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string, options?: { range?: { offset: number; length?: number } | { suffix: number } }): Promise<R2Body | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(keys: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: R2Listed[]; truncated: boolean; cursor?: string }>;
};
export type DubAi = { run(model: string, input: unknown): Promise<unknown> };
export type DubEnv = {
  DUB_FILES?: DubBucket;
  AI?: DubAi;
  /** Answers /api/releases, so files are only taken while the game is switched on. */
  policy?: () => Promise<unknown>;
};

export const DUB_GAME = "long-tieng";
/** Free Workers accept request bodies up to 100 MB. */
export const MAX_VIDEO_BYTES = 95 * 1024 * 1024;
export const MAX_TAKE_BYTES = 4 * 1024 * 1024;
/** A long, high-quality MP3 is still well under this. */
export const MAX_MUSIC_BYTES = 20 * 1024 * 1024;

/** MP3 files start with an ID3 tag or an MPEG audio frame. */
export function looksLikeMp3(bytes: Uint8Array) {
  return (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
}
/** Two minutes of 16 kHz mono WAV is about 3.8 MB. */
export const MAX_SPEECH_BYTES = 6 * 1024 * 1024;
export const KEEP_MS = 24 * 60 * 60 * 1000;
/**
 * All Lồng Tiếng files together stay under this, below R2's free 10 GB a month
 * (which every game on the account shares), so a full store never turns into a bill.
 */
export const STORAGE_CAP_BYTES = 9 * 1024 ** 3;
export const STORAGE_FULL = "Kho lưu video của web đã đầy. Bạn xoá bớt clip đã chuẩn bị, hoặc nhờ quản trị dọn kho rồi thử lại.";

/** Bytes kept now in room files and prepared clips. */
export async function storedBytes(bucket: DubBucket) {
  let total = 0;
  for (const prefix of ["dub/", "clips/"]) {
    let cursor: string | undefined;
    do {
      const page = await bucket.list({ prefix, cursor, limit: 1000 });
      for (const o of page.objects) total += o.size ?? 0;
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }
  return total;
}
const WHISPER = "@cf/openai/whisper-large-v3-turbo";
const TRANSLATE = "@cf/meta/m2m100-1.2b";

const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
const TAKE_TYPES: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg" };
const CONTENT_TYPES: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", ogg: "audio/ogg", mp3: "audio/mpeg", jpg: "image/jpeg" };
/** A saved clip's picture (see `dub-clips.ts`), readable by everyone in the host's room. */
const THUMB_PATH = /^\/api\/dub\/thumb\/([0-9a-f]{20})\/([a-z0-9]{12})\.jpg$/;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const baseType = (request: Request) => (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();

function hourStamp(now: number) {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}`;
}

/** A fresh room file name for a clip, removed with the room's files after 24 hours. */
export function roomVideoKey(now: number, ext: string) {
  return `dub/${hourStamp(now)}/${randomId(24)}/video.${ext}`;
}

/** Random lower-case letters and digits, for folder names and file tags. */
export function randomId(length: number) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
}

async function released(env: DubEnv) {
  if (!env.policy) return false;
  try { return available((await env.policy()) as Record<string, string[]>, DUB_GAME).online.length > 0; } catch { return false; }
}

export async function readBody(request: Request, limit: number) {
  const declared = Number(request.headers.get("Content-Length") ?? NaN);
  if (Number.isFinite(declared) && declared > limit) return null;
  const body = await request.arrayBuffer();
  return body.byteLength > 0 && body.byteLength <= limit ? body : null;
}

function base64(bytes: ArrayBuffer) {
  const view = new Uint8Array(bytes);
  let out = "";
  for (let i = 0; i < view.length; i += 0x8000) out += String.fromCharCode(...view.subarray(i, i + 0x8000));
  return btoa(out);
}

export async function serveFile(request: Request, bucket: DubBucket, key: string) {
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  let option: { offset: number; length?: number } | { suffix: number } | undefined;
  if (range && (range[1] || range[2])) {
    if (!range[1]) option = { suffix: Number(range[2]) };
    else option = { offset: Number(range[1]), ...(range[2] && { length: Number(range[2]) - Number(range[1]) + 1 }) };
  }
  const head = option ? await bucket.head(key) : null;
  if (option && !head) return new Response(null, { status: 404 });
  if (head && "offset" in option! && option.offset >= head.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${head.size}` } });
  const object = await bucket.get(key, option ? { range: option } : undefined);
  if (!object) return new Response(null, { status: 404 });
  const ext = key.split(".").pop() ?? "";
  const headers = new Headers({
    "Content-Type": object.httpMetadata?.contentType ?? CONTENT_TYPES[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff",
  });
  if (option && head) {
    const offset = "suffix" in option ? Math.max(0, head.size - option.suffix) : option.offset;
    const length = object.range?.length ?? ("suffix" in option ? head.size - offset : Math.min(option.length ?? head.size - offset, head.size - offset));
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${head.size}`);
    headers.set("Content-Length", String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  return new Response(object.body, { headers });
}

type Whisper = { text?: string; transcription_info?: { language?: string; duration?: number }; segments?: { start?: number; end?: number; text?: string; words?: { word?: string; start?: number; end?: number }[] }[] };

async function transcribe(request: Request, ai: DubAi) {
  const audio = await readBody(request, MAX_SPEECH_BYTES);
  if (!audio) return json({ error: "TOO_LARGE" }, 413);
  const heard = await ai.run(WHISPER, { audio: base64(audio), task: "transcribe", vad_filter: true, condition_on_previous_text: false }) as Whisper;
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
  const segments = (heard.segments ?? []).map(s => ({
    start: num(s.start), end: num(s.end), text: (s.text ?? "").trim(),
    words: (s.words ?? []).map(w => ({ word: w.word ?? "", start: num(w.start), end: num(w.end) })),
  })).filter(s => s.text);
  return json({ language: heard.transcription_info?.language ?? null, segments });
}

async function translate(request: Request, ai: DubAi) {
  const body = await readBody(request, 16 * 1024);
  let input: { from?: unknown; lines?: unknown } = {};
  try { input = body ? JSON.parse(new TextDecoder().decode(body)) : {}; } catch { /* checked below */ }
  const from = typeof input.from === "string" && /^[a-z]{2,3}$/.test(input.from) ? input.from : "en";
  if (!Array.isArray(input.lines) || input.lines.length > 20 || !input.lines.every(l => typeof l === "string" && l.length <= 400))
    return json({ error: "BAD_REQUEST" }, 400);
  const lines = await Promise.all((input.lines as string[]).map(async text => {
    if (!text.trim() || from === "vi") return text;
    try {
      const out = await ai.run(TRANSLATE, { text, source_lang: from, target_lang: "vi" }) as { translated_text?: string };
      return out.translated_text?.trim() || text;
    } catch { return text; }
  }));
  return json({ lines });
}

export async function dubFiles(request: Request, env: DubEnv, now = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const bucket = env.DUB_FILES;
  if (path.startsWith("/api/dub/file/")) {
    if (request.method !== "GET" && request.method !== "HEAD") return json({}, 405);
    const key = decodeURIComponent(path.slice("/api/dub/file/".length));
    if (!FILE_KEY.test(key)) return json({}, 404);
    if (!bucket) return json({ error: "STORAGE_OFF" }, 503);
    return serveFile(request, bucket, key);
  }
  const thumb = THUMB_PATH.exec(path);
  if (thumb) {
    if (request.method !== "GET" && request.method !== "HEAD") return json({}, 405);
    if (!bucket) return json({ error: "STORAGE_OFF" }, 503);
    return serveFile(request, bucket, `clips/${thumb[1]}/${thumb[2]}/thumb.jpg`);
  }
  if (request.method !== "POST") return json({}, 405);
  if (!(await released(env))) return json({ error: "MODE_LOCKED" }, 403);
  if (path === "/api/dub/transcribe" || path === "/api/dub/translate") {
    if (!env.AI) return json({ error: "AI_OFF" }, 503);
    try { return path.endsWith("transcribe") ? await transcribe(request, env.AI) : await translate(request, env.AI); }
    catch { return json({ error: "AI_FAILED" }, 502); }
  }
  if (!bucket) return json({ error: "STORAGE_OFF" }, 503);
  if (path === "/api/dub/video") {
    const ext = VIDEO_TYPES[baseType(request)];
    if (!ext) return json({ error: "BAD_TYPE" }, 415);
    const body = await readBody(request, MAX_VIDEO_BYTES);
    if (!body) return json({ error: "TOO_LARGE" }, 413);
    if ((await storedBytes(bucket)) + body.byteLength > STORAGE_CAP_BYTES) return json({ error: "STORAGE_FULL" }, 507);
    const key = roomVideoKey(now, ext);
    await bucket.put(key, body, { httpMetadata: { contentType: "video/" + ext } });
    return json({ key, aiAvailable: Boolean(env.AI) });
  }
  if (path === "/api/dub/take") {
    const ext = TAKE_TYPES[baseType(request)];
    const video = url.searchParams.get("video") ?? "";
    const line = url.searchParams.get("line") ?? "";
    const version = url.searchParams.get("v") ?? "";
    if (!ext) return json({ error: "BAD_TYPE" }, 415);
    if (!FILE_KEY.test(video) || !video.includes("/video.") || !/^[a-z0-9-]{1,24}$/.test(line) || !/^\d{1,3}$/.test(version)) return json({ error: "BAD_REQUEST" }, 400);
    if (!(await bucket.head(video))) return json({ error: "NO_VIDEO" }, 404);
    const body = await readBody(request, MAX_TAKE_BYTES);
    if (!body) return json({ error: "TOO_LARGE" }, 413);
    // A fresh tag on every upload: a new round reuses version numbers, and browsers keep old files.
    const key = video.replace(/video\.\w+$/, `take-${line}-${version}-${randomId(6)}.${ext}`);
    await bucket.put(key, body, { httpMetadata: { contentType: (ext === "ogg" ? "audio/ogg" : "audio/" + ext) } });
    return json({ key });
  }
  if (path === "/api/dub/music") {
    const video = url.searchParams.get("video") ?? "";
    if (baseType(request) !== "audio/mpeg") return json({ error: "BAD_TYPE" }, 415);
    if (!FILE_KEY.test(video) || !video.includes("/video.")) return json({ error: "BAD_REQUEST" }, 400);
    if (!(await bucket.head(video))) return json({ error: "NO_VIDEO" }, 404);
    const body = await readBody(request, MAX_MUSIC_BYTES);
    if (!body) return json({ error: "TOO_LARGE" }, 413);
    if (!looksLikeMp3(new Uint8Array(body))) return json({ error: "BAD_TYPE" }, 415);
    if ((await storedBytes(bucket)) + body.byteLength > STORAGE_CAP_BYTES) return json({ error: "STORAGE_FULL" }, 507);
    const key = musicKeyOf(video, randomId(6));
    await bucket.put(key, body, { httpMetadata: { contentType: "audio/mpeg" } });
    return json({ key });
  }
  return json({}, 404);
}

/** Hourly cron: removes everything uploaded more than 24 hours ago. */
export async function sweepDubFiles(bucket: DubBucket | undefined, now = Date.now()) {
  if (!bucket) return 0;
  let cursor: string | undefined;
  let removed = 0;
  do {
    const page = await bucket.list({ prefix: "dub/", cursor, limit: 1000 });
    const old = page.objects.filter(o => now - new Date(o.uploaded).getTime() > KEEP_MS).map(o => o.key);
    if (old.length) { await bucket.delete(old); removed += old.length; }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return removed;
}
