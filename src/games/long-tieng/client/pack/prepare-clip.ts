import { MAX_CLIP_SECONDS, type DubPack } from "../../logic/types";
import { roleName } from "../../logic/pack";
import { linesFromSegments } from "../../logic/transcript";
import { transcribe, translateLines, uploadMusic, uploadVideo } from "../api/dub-api";
import { fit720, probeVideo } from "../media/probe";
import { renderClip } from "../media/render-clip";
import { musicWav } from "../media/separate-music";
import { speechWav } from "../media/speech-audio";

const UPLOAD_LIMIT = 95 * 1024 * 1024;
const DIRECT_TYPES = ["video/mp4", "video/webm"];

export type PrepareStep = { text: string; part?: number };

export type PrepareOptions = { separateMusic?: boolean };

/**
 * From a picked file to an editable pack: shrink to 720p when needed, upload,
 * find the lines and make Vietnamese subtitles, and when asked, take the voices out of the
 * clip's sound for a background music track. Recognition or separation problems leave a note,
 * so the host can still type the lines in or play with the original sound muted under each line.
 */
export async function prepareClip(file: File, report: (step: PrepareStep) => void, signal?: AbortSignal, options: PrepareOptions = {}) {
  const info = await probeVideo(file);
  if (info.duration > MAX_CLIP_SECONDS + 0.5) throw new Error(`Clip dài ${Math.round(info.duration)} giây, chỉ nhận dưới 2 phút.`);
  const size = fit720(info.width, info.height);
  let upload: Blob = file;
  let width = info.width, height = info.height;
  const tooBig = size.width < info.width || size.height < info.height || file.size > UPLOAD_LIMIT || !DIRECT_TYPES.includes(file.type);
  if (tooBig) {
    const url = URL.createObjectURL(file);
    try {
      upload = await renderClip(url, { signal, onProgress: part => report({ text: "Đang thu nhỏ video về 720p", part }) });
    } finally { URL.revokeObjectURL(url); }
    ({ width, height } = size);
    if (upload.size > UPLOAD_LIMIT) throw new Error("Video vẫn còn quá lớn sau khi thu nhỏ.");
  }
  report({ text: "Đang tải video lên", part: 0 });
  const { key, aiAvailable } = await uploadVideo(upload, part => report({ text: "Đang tải video lên", part }));
  const pack: DubPack = { video: { key, duration: Math.min(info.duration, MAX_CLIP_SECONDS), width, height }, language: null, roles: [{ id: "r1", name: roleName(0) }], lines: [] };
  let note = "";
  // Older Workers omit this flag. Only skip recognition when explicitly unavailable.
  if (aiAvailable === false) {
    note = "Máy chủ chưa bật nhận diện giọng nói. Dừng video tại vị trí muốn lồng tiếng rồi bấm “Thêm câu”.";
  } else try {
    report({ text: "Đang tách tiếng để nhận diện" });
    const wav = await speechWav(upload);
    report({ text: "Máy đang nghe lời thoại" });
    const heard = await transcribe(wav);
    pack.language = heard.language && /^[a-z]{2,3}$/.test(heard.language) ? heard.language : null;
    pack.lines = linesFromSegments(heard.segments, pack.video!.duration, "r1");
    if (pack.lines.length && pack.language && pack.language !== "vi") {
      report({ text: "Đang dịch vietsub", part: 0 });
      const vi = await translateLines(pack.language, pack.lines.map(l => l.text), part => report({ text: "Đang dịch vietsub", part }));
      pack.lines.forEach((line, i) => { line.vi = vi[i] || line.text; });
    }
    if (!pack.lines.length) note = "Máy chưa nghe ra câu nào. Bạn thêm câu bằng tay nhé.";
  } catch (error) {
    note = (error instanceof Error ? error.message : "Chưa nhận diện được lời thoại.") + " Bạn thêm câu bằng tay nhé.";
  }
  if (options.separateMusic) {
    try {
      report({ text: "Đang chuẩn bị bộ tách nhạc nền" });
      const music = await musicWav(upload, (part, stage) => report({ text: stage === "download" ? "Đang tải mô hình tách nhạc (một lần)" : "Đang tách nhạc nền khỏi giọng gốc", part }), signal);
      report({ text: "Đang tải nhạc nền lên", part: 0 });
      pack.video!.music = await uploadMusic(key, music, part => report({ text: "Đang tải nhạc nền lên", part }));
    } catch (error) {
      if (signal?.aborted) throw error;
      const why = error instanceof Error ? error.message : "Chưa tách được nhạc nền.";
      note = [note, why + " Khi phát lại, tiếng gốc sẽ tắt trong từng câu thay vì dùng nhạc nền."].filter(Boolean).join(" ");
    }
  }
  return { pack, note };
}
