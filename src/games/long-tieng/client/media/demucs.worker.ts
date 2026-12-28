// Runs HTDemucs off the main thread, so the host's room keeps answering players while it works.
import * as ort from "onnxruntime-web/wasm";
import { CONSTANTS, DemucsProcessor } from "demucs-web";

export type DemucsRequest = { left: Float32Array; right: Float32Array };
export type DemucsReply =
  | { type: "progress"; stage: "download" | "separate"; part: number }
  | { type: "done"; left: Float32Array; right: Float32Array }
  | { type: "error"; message: string };

const MODEL_URL = CONSTANTS.DEFAULT_MODEL_URL;
const CACHE = "long-tieng-demucs-v1";
const post = (reply: DemucsReply, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(reply, transfer);

/** The model is about 170 MB, so it is downloaded once and kept in the browser's cache. */
async function model() {
  const cache = typeof caches === "undefined" ? null : await caches.open(CACHE).catch(() => null);
  const cached = await cache?.match(MODEL_URL);
  if (cached) return cached.arrayBuffer();
  const response = await fetch(MODEL_URL);
  if (!response.ok || !response.body) throw new Error("Không tải được mô hình tách nhạc nền.");
  const total = Number(response.headers.get("Content-Length")) || 0;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (total) post({ type: "progress", stage: "download", part: loaded / total });
  }
  const bytes = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
  await cache?.put(MODEL_URL, new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {});
  return bytes.buffer;
}

self.onmessage = async (event: MessageEvent<DemucsRequest>) => {
  try {
    const processor = new DemucsProcessor({
      ort,
      // Without cross-origin isolation the browser runs this on one thread.
      sessionOptions: { executionProviders: ["wasm"] },
      onProgress: ({ progress }) => post({ type: "progress", stage: "separate", part: progress }),
    });
    await processor.loadModel(await model());
    post({ type: "progress", stage: "separate", part: 0 });
    const { drums, bass, other } = await processor.separate(event.data.left, event.data.right);
    // Everything but the vocals is the background music.
    const left = new Float32Array(drums.left.length);
    const right = new Float32Array(drums.right.length);
    for (let i = 0; i < left.length; i++) {
      left[i] = drums.left[i] + bass.left[i] + other.left[i];
      right[i] = drums.right[i] + bass.right[i] + other.right[i];
    }
    post({ type: "done", left, right }, [left.buffer, right.buffer]);
  } catch (error) {
    post({ type: "error", message: error instanceof Error ? error.message : "Chưa tách được nhạc nền." });
  }
};
