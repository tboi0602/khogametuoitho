import { backgroundOf, DEMUCS_RATE } from "./demucs";
import { encodeWav } from "./wav";

/** 32 kHz keeps two minutes of stereo music near 15 MB, and still sounds full. */
const MUSIC_RATE = 32000;

/**
 * The clip's sound with the voices taken out, as stereo WAV. It runs once, on the host's
 * computer, while the clip is prepared; every player then only downloads the result.
 */
export async function musicWav(file: Blob, onProgress: (part: number, stage: "download" | "separate") => void, signal?: AbortSignal) {
  const decoder = new OfflineAudioContext(2, 1, DEMUCS_RATE);
  let decoded: AudioBuffer;
  try { decoded = await decoder.decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error("Trình duyệt không đọc được tiếng của video này."); }
  const left = decoded.getChannelData(0);
  const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;
  const music = await backgroundOf({ left, right }, onProgress, signal);
  const frames = Math.max(1, Math.ceil(music.left.length * MUSIC_RATE / DEMUCS_RATE));
  const resampler = new OfflineAudioContext(2, frames, MUSIC_RATE);
  const buffer = resampler.createBuffer(2, music.left.length, DEMUCS_RATE);
  buffer.copyToChannel(new Float32Array(music.left), 0);
  buffer.copyToChannel(new Float32Array(music.right), 1);
  const source = resampler.createBufferSource();
  source.buffer = buffer;
  source.connect(resampler.destination);
  source.start();
  const out = await resampler.startRendering();
  return new Blob([encodeWav([out.getChannelData(0), out.getChannelData(1)], MUSIC_RATE)], { type: "audio/wav" });
}
