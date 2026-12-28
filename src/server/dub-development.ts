import { openAsBlob } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { KEEP_MS, sweepDubFiles, type DubBucket } from "../../cloudflare/dub-storage";
import { FILE_KEY } from "../games/long-tieng/logic/pack";

// The dev server shares files between browsers, including after hot reloads.
// Keep media outside public/ and use the same key rules as R2.
export function localDubBucket(directory: string): DubBucket {
  function path(key: string) {
    if (!FILE_KEY.test(key)) throw new Error("Invalid dubbing file key");
    return join(directory, key.replaceAll("/", "_"));
  }

  async function metadata(key: string) {
    try {
      return await stat(path(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async function info(key: string) {
    const file = await metadata(key);
    if (!file || Date.now() - file.mtimeMs < KEEP_MS) return file;
    await bucket.delete(key);
    return null;
  }

  let nextCleanup = 0;
  const bucket: DubBucket = {
    async put(key, data) {
      await mkdir(directory, { recursive: true });
      // No cron on next dev. Clean up on the first upload after a restart
      // and hourly during play. Reads also reject expired files immediately.
      if (Date.now() >= nextCleanup) {
        nextCleanup = Date.now() + 3_600_000;
        await sweepDubFiles(bucket);
      }
      const bytes = data instanceof ReadableStream ? await new Response(data).arrayBuffer() : data;
      await writeFile(path(key), bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    },
    async head(key) {
      const file = await info(key);
      return file && { size: file.size };
    },
    async get(key, options) {
      if (!(await info(key))) return null;
      const blob = await openAsBlob(path(key));
      const format = key.endsWith(".ogg") ? "ogg" : key.endsWith(".mp4") ? "mp4" : key.endsWith(".mp3") ? "mpeg" : "webm";
      const contentType = (key.includes("/video.") ? "video/" : "audio/") + format;
      const object = { size: blob.size, httpMetadata: { contentType } };
      const range = options?.range;
      if (!range) return { ...object, body: blob.stream() };
      const offset = "suffix" in range ? Math.max(0, blob.size - range.suffix) : range.offset;
      const part = blob.slice(offset, "length" in range && range.length !== undefined ? offset + range.length : undefined);
      return { ...object, body: part.stream(), range: { offset, length: part.size } };
    },
    async list({ prefix }) {
      const objects = [];
      await mkdir(directory, { recursive: true });
      for (const name of await readdir(directory)) {
        const key = name.replaceAll("_", "/");
        if (!key.startsWith(prefix) || !FILE_KEY.test(key)) continue;
        const file = await metadata(key);
        if (file) objects.push({ key, uploaded: file.mtime, size: file.size });
      }
      return { objects, truncated: false };
    },
    async delete(keys) {
      for (const key of [keys].flat()) await rm(path(key), { force: true });
    },
  };
  return bucket;
}

export const developmentDubBucket = localDubBucket(join(process.cwd(), ".next", "dev", "cache", "long-tieng"));
