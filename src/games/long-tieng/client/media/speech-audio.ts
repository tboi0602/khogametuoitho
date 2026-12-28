import { encodeWav } from "./wav";

const RATE = 16000;

/** The clip's sound as 16 kHz mono WAV, for speech recognition on the Worker. */
export async function speechWav(file: Blob) {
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
  const mono = await offline.startRendering();
  return new Blob([encodeWav(mono.getChannelData(0), RATE)], { type: "audio/wav" });
}
