export type Microphone = { track: MediaStreamTrack; level: () => number; close: () => void };

function explain(cause: unknown) {
  const name = cause instanceof DOMException ? cause.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Trình duyệt đang chặn micro. Hãy cho phép micro ở biểu tượng cạnh thanh địa chỉ rồi bật lại.";
  if (name === "NotFoundError") return "Không tìm thấy micro trên máy này.";
  if (name === "NotReadableError") return "Micro đang được ứng dụng khác dùng hoặc bị lỗi.";
  return "Không bật được micro. Hãy thử lại.";
}

/** Closing really releases the device, so the browser's recording mark goes away. */
export async function openMicrophone(onEnded: () => void): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Trình duyệt này không hỗ trợ micro hoặc trang chưa chạy qua HTTPS.");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (cause) {
    throw new Error(explain(cause));
  }
  const track = stream.getAudioTracks()[0];
  track.addEventListener("ended", onEnded);
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    track,
    level() {
      analyser.getFloatTimeDomainData(samples);
      return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
    },
    close() {
      track.removeEventListener("ended", onEnded);
      track.stop();
      void context.close();
    },
  };
}
