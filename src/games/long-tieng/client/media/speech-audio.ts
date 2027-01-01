import { encodeWav } from "./wav";

const RATE = 16000;
/** Each piece sent for recognition stays this long or shorter, the size already known to work. */
export const PIECE_SECONDS = 120;
/** A piece ends at the quietest moment in its last few seconds, so a word is rarely cut in half. */
const SEARCH_SECONDS = 15;

/**
 * Where to cut `samples` into pieces of at most `piece` seconds: at the quietest 0.1 s in the last
 * `search` seconds before each limit. Returns sample offsets, the first being 0.
 */
export function speechCuts(samples: Float32Array, rate = RATE, piece = PIECE_SECONDS, search = SEARCH_SECONDS) {
  const cuts = [0];
  const window = Math.max(1, Math.round(rate / 10));
  while (samples.length - cuts[cuts.length - 1] > piece * rate) {
    const start = cuts[cuts.length - 1];
    const limit = start + piece * rate;
    let best = limit, quietest = Infinity;
    for (let at = Math.max(start + window, limit - search * rate); at + window <= limit; at += window) {
      let energy = 0;
      for (let i = at; i < at + window; i++) energy += samples[i] * samples[i];
      if (energy < quietest) { quietest = energy; best = at + Math.floor(window / 2); }
    }
    cuts.push(best);
  }
  return cuts;
}

/**
 * The clip's sound as 16 kHz mono WAV pieces for speech recognition on the Worker, each with where
 * it starts in the clip (seconds). A clip of two minutes or less is one piece.
 */
export async function speechPieces(file: Blob) {
  const probe = new AudioContext();
  let decoded: AudioBuffer;
  try { decoded = await probe.decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error("Trình duyệt không đọc được tiếng của video này."); }
  finally { void probe.close(); }
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * RATE)), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const cuts = speechCuts(samples);
  return cuts.map((at, i) => ({
    offset: at / RATE,
    wav: new Blob([encodeWav(samples.subarray(at, cuts[i + 1] ?? samples.length), RATE)], { type: "audio/wav" }),
  }));
}

/** The whole sound as one WAV (kept for callers that want a single piece). */
export async function speechWav(file: Blob) {
  return (await speechPieces(file))[0].wav;
}
