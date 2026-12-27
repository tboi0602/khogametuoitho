const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];

export function micType() {
  return typeof MediaRecorder === "undefined" ? "" : TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? "";
}

/** The microphone, asked for once per match and released when the booth closes. */
export async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Trình duyệt này không cho dùng micro.");
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    throw new Error("Bạn cần cho phép dùng micro để thu giọng.");
  }
}

/** Starts recording; `stop()` resolves with the sound and when it actually started. */
export function startTake(stream: MediaStream) {
  const type = micType();
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const started = new Promise<number>(resolve => { recorder.onstart = () => resolve(performance.now()); });
  recorder.start();
  return {
    started,
    stop() {
      return new Promise<Blob>(resolve => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: (recorder.mimeType || type || "audio/webm").split(";")[0] }));
        if (recorder.state !== "inactive") recorder.stop();
      });
    },
  };
}
