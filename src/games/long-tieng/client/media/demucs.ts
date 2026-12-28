// Voice separation for the background music, run once in the host's browser (HTDemucs through
// demucs-web and ONNX Runtime Web, on the CPU). The model, about 170 MB, comes from Hugging Face
// the first time and then stays in the browser's cache.
import type { DemucsReply } from "./demucs.worker";

export type StereoPcm = { left: Float32Array; right: Float32Array };

/** Sample rate the model works at. */
export const DEMUCS_RATE = 44100;

export const separatorReady = true;

/** Everything in the clip's sound except the voices, at `DEMUCS_RATE`. */
export function backgroundOf(input: StereoPcm, onProgress: (part: number, stage: "download" | "separate") => void, signal?: AbortSignal) {
  return new Promise<StereoPcm>((resolve, reject) => {
    const worker = new Worker(new URL("./demucs.worker.ts", import.meta.url), { type: "module" });
    const stop = () => { worker.terminate(); reject(new DOMException("Đã huỷ", "AbortError")); };
    if (signal?.aborted) return stop();
    signal?.addEventListener("abort", stop, { once: true });
    const finish = () => { signal?.removeEventListener("abort", stop); worker.terminate(); };
    worker.onmessage = (event: MessageEvent<DemucsReply>) => {
      const reply = event.data;
      if (reply.type === "progress") onProgress(reply.part, reply.stage);
      else if (reply.type === "done") { finish(); resolve({ left: reply.left, right: reply.right }); }
      else { finish(); reject(new Error(reply.message)); }
    };
    worker.onerror = () => { finish(); reject(new Error("Máy bạn chưa chạy được bộ tách nhạc nền.")); };
    const left = new Float32Array(input.left);
    const right = new Float32Array(input.right);
    worker.postMessage({ left, right }, [left.buffer, right.buffer]);
  });
}
