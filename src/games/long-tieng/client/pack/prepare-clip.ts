import { MAX_CLIP_SECONDS, type DubPack } from "../../logic/types";
import { roleName } from "../../logic/pack";
import { linesFromSegments } from "../../logic/transcript";
import { transcribe, translateLines, uploadMusic, uploadVideo } from "../api/dub-api";
import { readClipFile } from "./clip-file";
import { fit720, probeVideo, sendsAsIs } from "../media/probe";
import { renderClip } from "../media/render-clip";
import { speechPieces } from "../media/speech-audio";
import { bitrateFor, clockText, editLength, keepsEverything, type ClipEdit } from "../media/clip-edit";

const UPLOAD_LIMIT = 95 * 1024 * 1024;
const DIRECT_TYPES = ["video/mp4", "video/webm"];

export type PrepareStep = { text: string; part?: number };

/**
 * From a picked file to an editable pack: cut and frame it when `edit` says so, shrink to 720p
 * when needed, upload, find the lines and make Vietnamese subtitles. Recognition problems leave an
 * empty script with a note, so the host can still type the lines in.
 */
export async function prepareClip(file: File, report: (step: PrepareStep) => void, signal?: AbortSignal, edit?: ClipEdit) {
  const info = await probeVideo(file);
  const cut = edit && !keepsEverything(edit, info.duration, info.width, info.height) ? edit : null;
  const duration = cut ? editLength(cut) : info.duration;
  if (duration > MAX_CLIP_SECONDS + 0.5) {
    throw new Error(`Clip dài ${clockText(duration)}, chỉ nhận dưới ${MAX_CLIP_SECONDS / 60} phút.` + (edit ? "" : " Bạn có thể cắt bớt trong “Tạo video trước”."));
  }
  const frame = cut?.crop ?? { x: 0, y: 0, width: info.width, height: info.height };
  const size = fit720(frame.width, frame.height);
  let upload: Blob = file;
  let width = info.width, height = info.height;
  // Up to 1080p, MP4 or WebM and under 95 MB: send the file itself, since re-recording takes as long
  // as the clip. Anything bigger, or another format such as iPhone .mov, is recorded again at 720p.
  const tooBig = !sendsAsIs(info.width, info.height) || file.size > UPLOAD_LIMIT || !DIRECT_TYPES.includes(file.type);
  if (cut || tooBig) {
    const url = URL.createObjectURL(file);
    try {
      upload = await renderClip(url, {
        signal, range: cut ? { start: cut.start, end: cut.end } : undefined, crop: cut?.crop,
        videoBitsPerSecond: bitrateFor(duration, UPLOAD_LIMIT),
        onProgress: part => report({ text: cut ? "Đang cắt và căn khung video" : "Đang thu nhỏ video về 720p", part }),
      });
    } finally { URL.revokeObjectURL(url); }
    ({ width, height } = size);
    if (upload.size > UPLOAD_LIMIT) throw new Error("Video vẫn còn quá lớn sau khi thu nhỏ.");
  }
  report({ text: "Đang tải video lên", part: 0 });
  const { key, aiAvailable } = await uploadVideo(upload, part => report({ text: "Đang tải video lên", part }));
  const pack: DubPack = { video: { key, duration: Math.min(duration, MAX_CLIP_SECONDS), width, height }, language: null, roles: [{ id: "r1", name: roleName(0) }], lines: [] };
  let note = "";
  // Older Workers omit this flag. Only skip recognition when explicitly unavailable.
  if (aiAvailable === false) {
    note = "Máy chủ chưa bật nhận diện giọng nói. Dừng video tại vị trí muốn lồng tiếng rồi bấm “Thêm câu”.";
  } else try {
    report({ text: "Đang tách tiếng để nhận diện" });
    const pieces = await speechPieces(upload);
    // Clips over two minutes go in pieces, so each request stays the size the Worker takes.
    const segments: Awaited<ReturnType<typeof transcribe>>["segments"] = [];
    let language: string | null = null;
    for (const [i, piece] of pieces.entries()) {
      report({ text: "Máy đang nghe lời thoại", ...(pieces.length > 1 && { part: i / pieces.length }) });
      const heard = await transcribe(piece.wav);
      language ??= heard.language;
      const shift = (t: number) => Math.round((t + piece.offset) * 100) / 100;
      segments.push(...heard.segments.map(s => ({ ...s, start: shift(s.start), end: shift(s.end), words: s.words?.map(w => ({ ...w, start: shift(w.start), end: shift(w.end) })) })));
    }
    pack.language = language && /^[a-z]{2,3}$/.test(language) ? language : null;
    pack.lines = linesFromSegments(segments, pack.video!.duration, "r1");
    if (pack.lines.length && pack.language && pack.language !== "vi") {
      report({ text: "Đang dịch vietsub", part: 0 });
      const vi = await translateLines(pack.language, pack.lines.map(l => l.text), part => report({ text: "Đang dịch vietsub", part }));
      pack.lines.forEach((line, i) => { line.vi = vi[i] || line.text; });
    }
    if (!pack.lines.length) note = "Máy chưa nghe ra câu nào. Bạn thêm câu bằng tay nhé.";
  } catch (error) {
    note = (error instanceof Error ? error.message : "Chưa nhận diện được lời thoại.") + " Bạn thêm câu bằng tay nhé.";
  }
  return { pack, note };
}

/** Brings back a clip saved as one file: uploads its video and music, keeps its script as it was. */
export async function importClipFile(file: File, report: (step: PrepareStep) => void) {
  report({ text: "Đang mở gói" });
  const opened = await readClipFile(file);
  report({ text: "Đang tải video lên", part: 0 });
  const { key } = await uploadVideo(opened.video, part => report({ text: "Đang tải video lên", part }));
  const video = { ...opened.pack.video, key };
  if (opened.music) {
    report({ text: "Đang tải nhạc nền lên", part: 0 });
    video.music = await uploadMusic(key, opened.music, part => report({ text: "Đang tải nhạc nền lên", part }));
  }
  const pack: DubPack = { ...opened.pack, video };
  return { pack, title: opened.title, note: `Đã mở gói “${opened.title || file.name}” với ${pack.lines.length} câu.` };
}
