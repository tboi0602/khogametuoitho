import { MAX_CLIP_SECONDS, MAX_LINES, MAX_ROLES, MAX_TEXT, type DubLine, type DubPack, type DubRole, type DubVideo } from "./types";

const ID = /^[a-z0-9-]{1,24}$/;
/** Keys come from the Worker (see `cloudflare/dub-storage.ts`), never from a player. */
// Recordings and music carry a random tag, so a file is never overwritten: a browser that kept an
// earlier round's file under the same name would otherwise play it again.
export const FILE_KEY = /^dub\/\d{10}\/[a-z0-9]{24}\/(video\.(mp4|webm)|music(-[a-z0-9]{6})?\.mp3|take-[a-z0-9-]{1,24}-\d{1,3}(-[a-z0-9]{6})?\.(webm|mp4|ogg))$/;
/** A line shorter than this cannot be recorded in time. */
export const MIN_LINE_SECONDS = 0.3;

const round = (value: number) => Math.round(value * 100) / 100;
const text = (value: unknown) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT) : "";
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function normalizeVideo(raw: unknown): DubVideo | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (typeof v.key !== "string" || !FILE_KEY.test(v.key) || !v.key.includes("/video.")) return null;
  if (!finite(v.duration) || v.duration <= 0 || v.duration > MAX_CLIP_SECONDS + 1) return null;
  if (!finite(v.width) || !finite(v.height) || v.width < 16 || v.height < 16 || v.width > 4096 || v.height > 4096) return null;
  const video: DubVideo = { key: v.key, duration: round(v.duration), width: Math.round(v.width), height: Math.round(v.height) };
  // The music track always sits next to its own video.
  if (typeof v.music === "string" && isMusicOf(v.music, v.key)) video.music = v.music;
  return video;
}

/** Where the Worker stores the clip's background music (MP3), next to its video. */
export const musicKeyOf = (videoKey: string, tag = "") => videoKey.replace(/video\.\w+$/, tag ? `music-${tag}.mp3` : "music.mp3");

/** A music file sits in the same folder as its own video. */
export const isMusicOf = (music: string, videoKey: string) =>
  FILE_KEY.test(music) && /\/music(-[a-z0-9]{6})?\.mp3$/.test(music) && music.slice(0, music.lastIndexOf("/")) === videoKey.slice(0, videoKey.lastIndexOf("/"));

export const roleName = (index: number) => "Nhân vật " + String.fromCharCode(65 + (index % 26));

/** Cleans a pack sent by the host: sorted lines inside the clip, every line on an existing role. */
export function normalizePack(raw: unknown): DubPack | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const video = p.video === null ? null : normalizeVideo(p.video);
  if (p.video !== null && !video) return null;
  const language = typeof p.language === "string" && /^[a-z]{2,3}$/.test(p.language) ? p.language : null;
  if (!Array.isArray(p.roles) || !Array.isArray(p.lines) || p.roles.length > MAX_ROLES || p.lines.length > MAX_LINES) return null;
  const roles: DubRole[] = [];
  for (const [index, r] of p.roles.entries()) {
    const role = r as Record<string, unknown> | null;
    if (!role || typeof role.id !== "string" || !ID.test(role.id) || roles.some(x => x.id === role.id)) return null;
    roles.push({ id: role.id, name: text(role.name).slice(0, 32) || roleName(index) });
  }
  const limit = video?.duration ?? MAX_CLIP_SECONDS;
  const lines: DubLine[] = [];
  for (const l of p.lines) {
    const line = l as Record<string, unknown> | null;
    if (!line || typeof line.id !== "string" || !ID.test(line.id) || lines.some(x => x.id === line.id)) return null;
    if (!finite(line.start) || !finite(line.end)) return null;
    const start = round(Math.max(0, Math.min(limit, line.start)));
    const end = round(Math.max(0, Math.min(limit, line.end)));
    if (end - start < MIN_LINE_SECONDS - 0.001) return null;
    const role = typeof line.role === "string" && roles.some(r => r.id === line.role) ? line.role : roles[0]?.id;
    if (!role) return null;
    const heard = text(line.text);
    lines.push({ id: line.id, start, end, text: heard, vi: text(line.vi) || heard, role });
  }
  lines.sort((a, b) => a.start - b.start || a.end - b.end);
  return { video, language, roles, lines };
}

/** Roles that have at least one line, in the order the host listed them. */
export function speakingRoles(pack: Pick<DubPack, "roles" | "lines">) {
  return pack.roles.filter(role => pack.lines.some(line => line.role === role.id));
}

/** Problems that keep the host from starting, in Vietnamese. */
export function packProblems(pack: DubPack, players: number) {
  const problems: string[] = [];
  if (!pack.video) problems.push("Chưa có video.");
  if (!pack.lines.length) problems.push("Chưa có câu thoại nào.");
  if (pack.lines.length && pack.lines.length < players) problems.push(`Cần ít nhất ${players} câu để ai cũng có phần.`);
  for (let i = 1; i < pack.lines.length; i++) {
    if (pack.lines[i].start < pack.lines[i - 1].end - 0.05) { problems.push("Có câu bị chồng giờ lên câu trước."); break; }
  }
  return problems;
}
