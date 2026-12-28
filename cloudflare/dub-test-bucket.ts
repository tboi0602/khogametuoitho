import type { DubBucket } from "./dub-storage";

/** An in-memory R2 bucket for tests; `clock.now` is the upload time it records. */
export function fakeBucket(clock: { now: number }) {
  const files = new Map<string, { data: Uint8Array; type?: string; uploaded: Date }>();
  const bucket: DubBucket = {
    async put(key, value, options) {
      const data = value instanceof ReadableStream ? new Uint8Array(await new Response(value).arrayBuffer()) : new Uint8Array(value as ArrayBuffer);
      files.set(key, { data, type: options?.httpMetadata?.contentType, uploaded: new Date(clock.now) });
    },
    async head(key) { const f = files.get(key); return f ? { size: f.data.length } : null; },
    async get(key, options) {
      const f = files.get(key);
      if (!f) return null;
      let offset = 0, length = f.data.length;
      const range = options?.range;
      if (range && "suffix" in range) { offset = f.data.length - range.suffix; length = range.suffix; }
      else if (range) { offset = range.offset; length = range.length ?? f.data.length - offset; }
      const slice = f.data.slice(offset, offset + length);
      return { body: new Response(slice).body!, size: f.data.length, httpMetadata: { contentType: f.type }, ...(range && { range: { offset, length: slice.length } }) };
    },
    async delete(keys) { for (const k of [keys].flat()) files.delete(k); },
    async list({ prefix }) { return { objects: [...files].filter(([k]) => k.startsWith(prefix)).map(([key, f]) => ({ key, uploaded: f.uploaded, size: f.data.length })), truncated: false }; },
  };
  return { bucket, files };
}
