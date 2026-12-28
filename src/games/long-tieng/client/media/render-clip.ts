import { DubMixer, type Mix } from "./dub-mixer";
import { fit720 } from "./probe";
import { drawSubtitle } from "./subtitle-canvas";

export type Caption = { start: number; end: number; text: string; speaker?: string };

const TYPES = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export function recorderType() {
  return typeof MediaRecorder === "undefined" ? "" : TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? "";
}

/**
 * Plays the clip once, off screen, and records it at no more than 720p: with the recorded lines
 * mixed in and subtitles burned in for the final video, or as is to shrink a large upload.
 * It runs in real time, so a two-minute clip takes about two minutes.
 */
export async function renderClip(src: string, options: { mix?: Mix; captions?: Caption[]; onProgress?: (part: number) => void; signal?: AbortSignal }) {
  const type = recorderType();
  if (!type) throw new Error("Trình duyệt này không ghi được video. Bạn thử Chrome hoặc Edge.");
  const video = document.createElement("video");
  video.src = src;
  video.playsInline = true;
  video.preload = "auto";
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("Không mở được video để ghép."));
  });
  const size = fit720(video.videoWidth, video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const draw = canvas.getContext("2d")!;
  const context = new AudioContext();
  const output = context.createMediaStreamDestination();
  const mixer = new DubMixer(video, context, output);
  // Shrinking a video keeps its own sound; the finished dub passes its own mix.
  mixer.set(options.mix ?? { original: true });
  const stream = canvas.captureStream(30);
  output.stream.getAudioTracks().forEach(track => stream.addTrack(track));
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3_000_000, audioBitsPerSecond: 128_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  let frame = 0;
  let reported = 0;
  const paint = () => {
    draw.drawImage(video, 0, 0, size.width, size.height);
    const t = video.currentTime;
    // Overlapping lines all show, the earliest at the top.
    const said = options.captions?.filter(c => t >= c.start && t < c.end) ?? [];
    if (said.length) drawSubtitle(draw, size.width, size.height, said);
    // A few updates a second are enough for a progress bar.
    if (performance.now() - reported > 250) { reported = performance.now(); options.onProgress?.(Math.min(1, t / (video.duration || 1))); }
    frame = requestAnimationFrame(paint);
  };
  try {
    const finished = new Promise<void>((resolve, reject) => {
      video.onended = () => resolve();
      video.onerror = () => reject(new Error("Video dừng giữa chừng khi đang ghép."));
      options.signal?.addEventListener("abort", () => reject(new DOMException("Đã huỷ", "AbortError")), { once: true });
    });
    paint();
    recorder.start(1000);
    await mixer.play(0);
    await finished;
    await new Promise(resolve => setTimeout(resolve, 250));
  } finally {
    cancelAnimationFrame(frame);
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    if (recorder.state !== "inactive") { recorder.stop(); await stopped; }
    mixer.dispose();
    video.pause();
    stream.getTracks().forEach(track => track.stop());
    void context.close();
  }
  return new Blob(chunks, { type: type.split(";")[0] });
}
