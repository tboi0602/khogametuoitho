// Talks to `cloudflare/dub-storage.ts`. Files are named by the Worker; the browser never holds R2 keys.
import type { HeardSegment } from "../../logic/transcript";

export const fileUrl = (key: string) => "/api/dub/file/" + key;

const ERRORS: Record<string, string> = {
  MODE_LOCKED: "Game đang tắt nên chưa tải được file.",
  STORAGE_OFF: "Chỗ lưu video chưa được bật trên máy chủ.",
  AI_OFF: "Nhận diện lời thoại chưa được bật trên máy chủ.",
  AI_FAILED: "Máy chủ chưa nhận diện được lời thoại, bạn thử lại hoặc tự thêm câu.",
  TOO_LARGE: "File quá lớn.",
  BAD_TYPE: "Định dạng file không hỗ trợ. Nhạc nền cần là file MP3.",
  NO_VIDEO: "Video của phòng đã bị xoá.",
  STORAGE_FULL: "Kho lưu video của web đã đầy. Bạn xoá bớt clip đã chuẩn bị, hoặc nhờ quản trị dọn kho rồi thử lại.",
};

/** What a 404 without an error code means: nothing behind /api/dub answers this page. */
const NO_WORKER = "Không gặp máy chủ lưu video. Trên máy, bạn chạy `pnpm dev` hoặc `pnpm preview:cloudflare` (xem docs/games/long-tieng.md).";

export class DubApiError extends Error {}

async function fail(response: Response): Promise<never> {
  const code = await response.json().then((b: { error?: string }) => b.error ?? "", () => "");
  throw new DubApiError(ERRORS[code] ?? (response.status === 404 && !code ? NO_WORKER : `Máy chủ báo lỗi (${response.status}).`));
}

/** Upload with progress (fetch has no upload progress yet). */
function send(url: string, body: Blob, onProgress?: (part: number) => void) {
  return new Promise<{ key: string; aiAvailable?: boolean }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", body.type);
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress?.(event.loaded / event.total); };
    xhr.onerror = () => reject(new DubApiError("Mất mạng khi đang tải lên."));
    xhr.onload = () => {
      let parsed: { key?: string; error?: string; aiAvailable?: boolean } = {};
      try { parsed = JSON.parse(xhr.responseText); } catch { /* handled below */ }
      if (xhr.status === 200 && parsed.key) resolve({ key: parsed.key });
      else reject(new DubApiError(ERRORS[parsed.error ?? ""] ?? (xhr.status === 404 && !parsed.error ? NO_WORKER : `Máy chủ báo lỗi (${xhr.status}).`)));
    };
    xhr.send(body);
  });
}

export function uploadVideo(file: Blob, onProgress?: (part: number) => void) {
  return send("/api/dub/video/", file, onProgress);
}

export async function uploadTake(videoKey: string, lineId: string, version: number, audio: Blob) {
  const query = new URLSearchParams({ video: videoKey, line: lineId, v: String(version) });
  return (await send("/api/dub/take/?" + query, audio)).key;
}

/** The host's MP3 background music, stored next to the room's video. */
export async function uploadMusic(videoKey: string, mp3: Blob, onProgress?: (part: number) => void) {
  return (await send("/api/dub/music/?" + new URLSearchParams({ video: videoKey }), new Blob([mp3], { type: "audio/mpeg" }), onProgress)).key;
}

export async function transcribe(wav: Blob): Promise<{ language: string | null; segments: HeardSegment[] }> {
  const response = await fetch("/api/dub/transcribe/", { method: "POST", body: wav, headers: { "Content-Type": "audio/wav" } });
  if (!response.ok) await fail(response);
  return response.json();
}

/** Vietnamese subtitles, 12 lines per request so each Worker call stays small. */
export async function translateLines(from: string, lines: string[], onProgress?: (part: number) => void) {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 12) {
    const response = await fetch("/api/dub/translate/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from, lines: lines.slice(i, i + 12) }),
    });
    if (!response.ok) await fail(response);
    out.push(...(await response.json() as { lines: string[] }).lines);
    onProgress?.(Math.min(1, (i + 12) / lines.length));
  }
  return out;
}

export async function loadAudio(context: BaseAudioContext, key: string) {
  const response = await fetch(fileUrl(key)).catch(() => fetch(fileUrl(key)));
  if (!response.ok) throw new DubApiError(key.endsWith("/music.mp3") ? "Không tải được nhạc nền." : "Không tải được một câu đã thu.");
  return context.decodeAudioData(await response.arrayBuffer());
}
