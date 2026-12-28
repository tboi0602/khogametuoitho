import type { DubLine } from "../../logic/types";
import { startTake } from "../media/mic-recorder";

/**
 * Seconds of picture played before the line, as a countdown. The clip stays silent the whole time:
 * players hear the original line with "Xem" first, so nothing of it can leak into the recording.
 */
export const LEAD_IN = 2;
/** Recording starts a moment early so the first word is never cut. */
const PRE_ROLL = 0.15;
const TAIL = 0.35;

export type Recorded = { blob: Blob; offset: number; duration: number };

function until(video: HTMLVideoElement, time: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const check = () => {
      if (signal.aborted) return reject(new DOMException("Đã dừng", "AbortError"));
      if (video.currentTime >= time || video.ended) return resolve();
      if (video.paused) return reject(new DOMException("Đã dừng", "AbortError"));
      requestAnimationFrame(check);
    };
    check();
  });
}

/**
 * Plays the clip without sound from the lead-in to the end of the line and records the microphone over it.
 * `offset` says where the recording starts compared with the line, for lining it up later.
 */
export async function recordLine(video: HTMLVideoElement, stream: MediaStream, line: DubLine, signal: AbortSignal): Promise<Recorded> {
  video.muted = true;
  const from = Math.max(0, line.start - LEAD_IN);
  video.currentTime = from;
  await new Promise(resolve => video.addEventListener("seeked", resolve, { once: true }));
  await video.play();
  let take: ReturnType<typeof startTake> | null = null;
  try {
    await until(video, line.start - PRE_ROLL, signal);
    take = startTake(stream);
    const startedAt = await take.started;
    const offset = video.currentTime - line.start;
    await until(video, line.end + TAIL, signal);
    const blob = await take.stop();
    take = null;
    return { blob, offset, duration: (performance.now() - startedAt) / 1000 };
  } finally {
    if (take) void take.stop();
    video.pause();
    video.muted = false;
  }
}
