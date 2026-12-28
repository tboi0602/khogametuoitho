// One file that holds a prepared clip, to keep on the computer and bring back later:
// a ZIP with the video, the MP3 background music (if any) and `long-tieng.json`, which holds the
// lines with their times, subtitles and roles. Files are stored uncompressed: video and MP3
// would not shrink, and storing keeps saving and opening quick.
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { normalizePack } from "../../logic/pack";
import type { DubPack, DubVideo } from "../../logic/types";

export const CLIP_FILE_FORMAT = "long-tieng-pack";
const MANIFEST = "long-tieng.json";
/** Stands in for the video's name until the Worker gives the imported video its own. */
const PLACEHOLDER = "dub/0000000000/000000000000000000000000/video.mp4";

type Manifest = {
  format: typeof CLIP_FILE_FORMAT;
  version: 1;
  title: string;
  language: string | null;
  roles: DubPack["roles"];
  lines: DubPack["lines"];
  video: { file: string; duration: number; width: number; height: number };
  music: string | null;
};

export type ClipFile = { title: string; pack: DubPack & { video: DubVideo }; video: Blob; music: Blob | null };

async function download(url: string) {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) throw new Error("Không tải được file của clip để đóng gói.");
  return { data: new Uint8Array(await response.arrayBuffer()), type: response.headers.get("Content-Type") ?? "" };
}

/** A safe file name from the clip's title. */
export function clipFileName(title: string) {
  const base = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40);
  return (base || "clip") + ".longtieng.zip";
}

/** Downloads the clip's files and puts them in one ZIP. */
export async function packClipFile(title: string, pack: DubPack & { video: DubVideo }, videoUrl: string, musicUrl: string | null) {
  const { data: video, type } = await download(videoUrl);
  const ext = type.includes("webm") ? "webm" : "mp4";
  const music = musicUrl ? (await download(musicUrl)).data : null;
  const manifest: Manifest = {
    format: CLIP_FILE_FORMAT, version: 1, title, language: pack.language, roles: pack.roles, lines: pack.lines,
    video: { file: "video." + ext, duration: pack.video.duration, width: pack.video.width, height: pack.video.height },
    music: music ? "music.mp3" : null,
  };
  const files: Zippable = { [MANIFEST]: strToU8(JSON.stringify(manifest, null, 2)), [manifest.video.file]: [video, { level: 0 }] };
  if (music) files["music.mp3"] = [music, { level: 0 }];
  return new Blob([zipSync(files) as Uint8Array<ArrayBuffer>], { type: "application/zip" });
}

export const isClipFile = (file: File) => /\.zip$/i.test(file.name) || file.type === "application/zip" || file.type === "application/x-zip-compressed";

/** Opens a clip file made by `packClipFile`. The video still has to be uploaded to get its name. */
export async function readClipFile(file: File): Promise<ClipFile> {
  let entries: Record<string, Uint8Array>;
  try { entries = unzipSync(new Uint8Array(await file.arrayBuffer())); }
  catch { throw new Error("Không mở được file gói này."); }
  let manifest: Manifest;
  try { manifest = JSON.parse(strFromU8(entries[MANIFEST])); }
  catch { throw new Error("File này không phải gói Lồng Tiếng."); }
  if (manifest?.format !== CLIP_FILE_FORMAT) throw new Error("File này không phải gói Lồng Tiếng.");
  if (manifest.version !== 1) throw new Error("Gói này được tạo từ bản game mới hơn.");
  const ext = manifest.video?.file === "video.webm" ? "webm" : "mp4";
  const video = entries["video." + ext];
  if (!video) throw new Error("Gói thiếu video.");
  const music = manifest.music ? entries["music.mp3"] : undefined;
  const pack = normalizePack({ language: manifest.language, roles: manifest.roles, lines: manifest.lines, video: { ...manifest.video, key: PLACEHOLDER } });
  if (!pack?.video) throw new Error("Lời thoại trong gói chưa hợp lệ.");
  return {
    title: typeof manifest.title === "string" ? manifest.title.slice(0, 60) : "",
    pack: { ...pack, video: pack.video },
    video: new Blob([video as Uint8Array<ArrayBuffer>], { type: "video/" + ext }),
    music: music ? new Blob([music as Uint8Array<ArrayBuffer>], { type: "audio/mpeg" }) : null,
  };
}

/** Saves a blob through the browser's download. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
