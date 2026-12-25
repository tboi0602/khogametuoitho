import { createCanvas, drawSlide } from "./draw-slide";
import { saveFile } from "./save-file";
import { fileName, type Slide } from "./slides";

const WIDTH = 1024;
const HEIGHT = 872; // Even, and leaves the drawing uncropped under its heading.
const FPS = 10;
const TEXT_MS = 2000;
const DRAWING_MS = 3000;
const FORMATS = ["video/mp4;codecs=avc1.640028", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];

const slideMs = (slide: Slide) => slide.kind === "drawing" ? DRAWING_MS : TEXT_MS;

export function videoFormat(): string | null {
  if (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  return FORMATS.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export const videoSeconds = (slides: readonly Slide[]) =>
  Math.round(slides.reduce((sum, slide) => sum + slideMs(slide), 0) / 1000);

/** Browsers record canvases in real time, so this takes as long as the video. */
export async function saveAlbumVideo(
  slides: readonly Slide[],
  title: string,
  signal: AbortSignal,
  onProgress: (ratio: number) => void,
): Promise<void> {
  const mimeType = videoFormat();
  if (!mimeType || !slides.length) throw new Error("Video export unavailable");
  const [canvas, ctx] = createCanvas(WIDTH, HEIGHT);
  const [frame, frameCtx] = createCanvas(WIDTH, HEIGHT);
  const total = slides.reduce((sum, slide) => sum + slideMs(slide), 0);
  let shown = -1;
  let ends = 0;
  let started = performance.now();

  // Returns false after the last slide. The moving bar keeps frames coming.
  const paint = () => {
    const elapsed = performance.now() - started;
    while (elapsed >= ends) {
      if (++shown >= slides.length) return false;
      ends += slideMs(slides[shown]);
      if (elapsed < ends) drawSlide(frameCtx, slides[shown], 0, 0, WIDTH, HEIGHT);
    }
    ctx.drawImage(frame, 0, 0);
    ctx.fillStyle = "#e5483b";
    ctx.fillRect(0, HEIGHT - 8, WIDTH * Math.min(1, elapsed / total), 8);
    onProgress(Math.min(1, elapsed / total));
    return true;
  };

  signal.throwIfAborted();
  paint();
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 });
  const parts: Blob[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
      recorder.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
      recorder.onerror = () => reject(new Error("Video recording failed"));
      recorder.onstop = () => resolve();
      signal.addEventListener("abort", stop, { once: true });
      recorder.start(1000);
      started = performance.now();
      timer = setInterval(() => { if (!paint()) { clearInterval(timer); stop(); } }, 1000 / FPS);
    });
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach((track) => track.stop());
  }
  signal.throwIfAborted();
  if (!parts.length) throw new Error("Empty recording");
  const type = mimeType.split(";")[0];
  saveFile(new Blob(parts, { type }), fileName(title, type === "video/mp4" ? "mp4" : "webm"));
}
