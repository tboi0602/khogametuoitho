// "Tài nguyên" on /setting: everything kept in the Lồng Tiếng R2 bucket, for the admin to see and remove.
// Room files sit under `dub/<hour>/<24 chars>/` and go by themselves after 24 hours; prepared clips sit
// under `clips/<account hash>/<id>/` (see `dub-clips.ts`). Anything else is listed file by file.
import { refuseUnlessAdmin, type AccountsEnv } from "./accounts";
import { thumbPath } from "./dub-clips";
import { STORAGE_CAP_BYTES, type DubBucket } from "./dub-storage";
import { cachedUsage } from "./cf-usage";
import type { BudgetEnv } from "../src/server/turn-budget";

export type ResourcesEnv = AccountsEnv & BudgetEnv & { DUB_FILES?: DubBucket };

export type AdminClip = {
  prefix: string; id: string; title: string; owner: string | null; account: string;
  bytes: number; files: number; savedAt: number | null; playedAt: number | null; thumb: string | null;
  lines: number; roles: string[];
};
export type AdminRoom = { prefix: string; bytes: number; files: number; video: string | null; music: boolean; takes: number; uploadedAt: number };
export type AdminFile = { key: string; bytes: number; uploadedAt: number };
export type Resources = { cap: number; used: number; clips: AdminClip[]; rooms: AdminRoom[]; others: AdminFile[]; truncated: boolean };

const CLIP_PREFIX = /^clips\/([0-9a-f]{20})\/([a-z0-9]{12})\/$/;
const ROOM_PREFIX = /^dub\/\d{10}\/[a-z0-9]{24}\/$/;
/** Enough for a 9 GB bucket of small takes; past this the page says the list is cut. */
const MAX_OBJECTS = 20_000;
/** At most this many groups per delete, so one call stays well inside a Worker's limits. */
const MAX_DELETE = 50;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const time = (value: Date | string | undefined) => value ? new Date(value).getTime() : 0;

type Stored = { title?: string; owner?: string; savedAt?: number; playedAt?: number | null; thumb?: boolean; pack?: { lines?: { role: string }[]; roles?: { id: string; name: string }[] } };

async function listAll(bucket: DubBucket) {
  const objects: { key: string; size: number; uploaded: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: "", cursor, limit: 1000 });
    for (const o of page.objects) objects.push({ key: o.key, size: o.size ?? 0, uploaded: time(o.uploaded) });
    cursor = page.truncated && objects.length < MAX_OBJECTS ? page.cursor : undefined;
    if (page.truncated && !cursor) return { objects, truncated: true };
  } while (cursor);
  return { objects, truncated: false };
}

/** Everything in the bucket, grouped the way the admin page shows it. */
export async function listResources(bucket: DubBucket): Promise<Resources> {
  const { objects, truncated } = await listAll(bucket);
  const clips = new Map<string, AdminClip>();
  const rooms = new Map<string, AdminRoom>();
  const others: AdminFile[] = [];
  let used = 0;
  for (const o of objects) {
    used += o.size;
    const parts = o.key.split("/");
    const prefix = parts.slice(0, 3).join("/") + "/";
    const name = parts.slice(3).join("/");
    const clip = CLIP_PREFIX.exec(prefix);
    if (clip && name) {
      const entry = clips.get(prefix) ?? { prefix, id: clip[2], title: "", owner: null, account: clip[1], bytes: 0, files: 0, savedAt: null, playedAt: null, thumb: null, lines: 0, roles: [] };
      entry.bytes += o.size; entry.files++;
      clips.set(prefix, entry);
    } else if (ROOM_PREFIX.test(prefix) && name) {
      const entry = rooms.get(prefix) ?? { prefix, bytes: 0, files: 0, video: null, music: false, takes: 0, uploadedAt: 0 };
      entry.bytes += o.size; entry.files++;
      entry.uploadedAt = Math.max(entry.uploadedAt, o.uploaded);
      if (/^video\.(mp4|webm)$/.test(name)) entry.video = o.key;
      else if (/^music(-[a-z0-9]{6})?\.mp3$/.test(name)) entry.music = true;
      else if (name.startsWith("take-")) entry.takes++;
      rooms.set(prefix, entry);
    } else others.push({ key: o.key, bytes: o.size, uploadedAt: o.uploaded });
  }
  // Titles, owners and dates come from each clip's own clip.json.
  await Promise.all([...clips.values()].map(async entry => {
    const object = await bucket.get(entry.prefix + "clip.json");
    const stored = object ? await new Response(object.body).json().catch(() => null) as Stored | null : null;
    if (!stored) { entry.title = "(không đọc được clip.json)"; return; }
    entry.title = stored.title ?? "";
    entry.owner = typeof stored.owner === "string" ? stored.owner : null;
    entry.savedAt = stored.savedAt ?? null;
    entry.playedAt = stored.playedAt ?? null;
    entry.thumb = stored.thumb ? thumbPath("clips/" + entry.account + "/", entry.id) : null;
    const lines = stored.pack?.lines ?? [];
    entry.lines = lines.length;
    entry.roles = (stored.pack?.roles ?? []).filter(r => lines.some(l => l.role === r.id)).map(r => r.name);
  }));
  return {
    cap: STORAGE_CAP_BYTES, used, truncated,
    clips: [...clips.values()].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0)),
    rooms: [...rooms.values()].sort((a, b) => b.uploadedAt - a.uploadedAt),
    others: others.sort((a, b) => b.uploadedAt - a.uploadedAt),
  };
}

/** Removes whole clips or rooms (by folder) and single other files. Returns how many files went. */
export async function deleteResources(bucket: DubBucket, targets: unknown): Promise<number | null> {
  if (!Array.isArray(targets) || !targets.length || targets.length > MAX_DELETE) return null;
  const doomed: string[] = [];
  for (const target of targets) {
    if (typeof target !== "string" || !target || target.length > 512) return null;
    if (CLIP_PREFIX.test(target) || ROOM_PREFIX.test(target)) {
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix: target, cursor, limit: 1000 });
        doomed.push(...page.objects.map(o => o.key));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
    } else if (!target.endsWith("/")) {
      // A single file outside the usual folders: only if it is really there.
      if (await bucket.head(target)) doomed.push(target);
    } else return null;
  }
  for (let i = 0; i < doomed.length; i += 1000) await bucket.delete(doomed.slice(i, i + 1000));
  return doomed.length;
}

/** POST /api/account/settings/resources, admin only: `{ action: "list" }` or `{ action: "delete", targets }`. */
export async function settingsResources(request: Request, env: ResourcesEnv) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  // Cookies go with cross-site requests too, so changes must come from this site.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Yêu cầu bị từ chối." }, 403);
  const refused = await refuseUnlessAdmin(request, env);
  if (refused) return refused;
  const raw = await request.text();
  if (raw.length > 64 * 1024) return json({ error: "Payload too large" }, 413);
  let body: { action?: unknown; targets?: unknown; fresh?: unknown } | null = null;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body?.action === "usage") return json({ ok: true, usage: await cachedUsage(env, body.fresh === true) });
  const bucket = env.DUB_FILES;
  if (!bucket) return json({ error: "Chỗ lưu video chưa được bật trên máy chủ." }, 503);
  if (body?.action === "list") return json({ ok: true, resources: await listResources(bucket) });
  if (body?.action === "delete") {
    const removed = await deleteResources(bucket, body.targets);
    if (removed === null) return json({ error: "Danh sách cần xoá không hợp lệ." }, 400);
    return json({ ok: true, removed, resources: await listResources(bucket) });
  }
  return json({ error: "Hành động không hợp lệ" }, 400);
}
