// Cutting and framing a clip before it is saved ("Tạo video trước"): only the chosen part, in the
// chosen frame, is recorded and uploaded, so the store keeps just that.
import { MAX_CLIP_SECONDS } from "../../logic/types";

export type Crop = { x: number; y: number; width: number; height: number };
/** `start`/`end` in seconds of the source; `crop` in source pixels. */
export type ClipEdit = { start: number; end: number; crop: Crop };
/** Width ÷ height, or null to keep the video's own shape. */
export type Aspect = number | null;

export const ASPECTS: { label: string; value: Aspect }[] = [
  { label: "Giữ nguyên", value: null }, { label: "16:9", value: 16 / 9 }, { label: "4:3", value: 4 / 3 },
  { label: "1:1", value: 1 }, { label: "9:16", value: 9 / 16 },
];

const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);

/**
 * The crop for a shape and a zoom (1 = as large as fits, 2 = half as wide), centred on `cx`,`cy`
 * (0..1 of the video) and kept inside it.
 */
export function cropFor(videoWidth: number, videoHeight: number, aspect: Aspect, zoom: number, cx = 0.5, cy = 0.5): Crop {
  const shape = aspect ?? videoWidth / videoHeight;
  let width = videoWidth, height = videoWidth / shape;
  if (height > videoHeight) { height = videoHeight; width = videoHeight * shape; }
  const scale = 1 / Math.min(4, Math.max(1, zoom));
  width = even(width * scale); height = even(height * scale);
  const x = Math.round(Math.min(videoWidth - width, Math.max(0, cx * videoWidth - width / 2)));
  const y = Math.round(Math.min(videoHeight - height, Math.max(0, cy * videoHeight - height / 2)));
  return { x, y, width, height };
}

export const editLength = (edit: Pick<ClipEdit, "start" | "end">) => Math.max(0, edit.end - edit.start);

/** Problems that keep the cut from being used, in Vietnamese. */
export function editProblems(edit: ClipEdit, duration: number) {
  const problems: string[] = [];
  const length = editLength(edit);
  if (length < 1) problems.push("Đoạn đã chọn cần dài ít nhất 1 giây.");
  if (length > MAX_CLIP_SECONDS + 0.5) problems.push(`Đoạn đã chọn dài ${clockText(length)}, chỉ nhận dưới ${MAX_CLIP_SECONDS / 60} phút. Bạn cắt ngắn lại nhé.`);
  if (edit.start < 0 || edit.end > duration + 0.05) problems.push("Đoạn đã chọn nằm ngoài video.");
  return problems;
}

/** The whole video in its own frame: nothing to cut, so the file can go up as it is. */
export const keepsEverything = (edit: ClipEdit, duration: number, width: number, height: number) =>
  edit.start <= 0.05 && edit.end >= duration - 0.05 && edit.crop.x === 0 && edit.crop.y === 0 &&
  Math.abs(edit.crop.width - width) <= 2 && Math.abs(edit.crop.height - height) <= 2;

/** A video bitrate that keeps `seconds` of recording under `bytes`, at most 3 Mbit/s. */
export function bitrateFor(seconds: number, bytes: number) {
  const audio = 128_000;
  return Math.round(Math.max(600_000, Math.min(3_000_000, (bytes * 8 * 0.85) / Math.max(1, seconds) - audio)));
}

/** 83.4 → "1:23". */
export function clockText(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
