import { unzipSync } from "fflate";
import samples from "./samples.json";
import type { Sample } from "../cues/cue";
const filename = (kind: Sample, index: number) => kind + "-" + index + ".mp3";
type Bundle = "steps" | "actions" | "forest";
export function soundBank(ctx: AudioContext, signal: AbortSignal) {
  const cache = new Map<string, AudioBuffer>();
  const loading = new Map<Bundle, Promise<void>>();
  const retry = new Map<Bundle, number>();
  const queue = new Map<string, Uint8Array>();
  const waiting = new Map<string, Set<() => void>>();
  let active = 0,
    started = false;
  function ready(id: string) {
    for (const done of waiting.get(id) ?? []) done();
    waiting.delete(id);
  }
  // Decode at most two samples together. A cue requested by gameplay jumps the queue.
  function decode() {
    while (!signal.aborted && active < 2 && queue.size) {
      const id =
        Array.from(waiting.keys()).find((id) => queue.has(id)) ??
        queue.keys().next().value!;
      const data = queue.get(id)!;
      queue.delete(id);
      active++;
      void ctx
        .decodeAudioData(data.slice().buffer)
        .then((b) => {
          if (!signal.aborted) cache.set(id, b);
        })
        .catch(() => {
          /* Procedural fallback remains available */
        })
        .finally(() => {
          active--;
          ready(id);
          decode();
        });
    }
  }
  function load(name: Bundle) {
    const current = loading.get(name);
    if (current) return current;
    if (signal.aborted || performance.now() < (retry.get(name) ?? 0))
      return Promise.resolve();
    const task = fetch("/games/mist-herd/audio/" + name + ".pack", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    })
      .then((r) => {
        if (!r.ok) throw Error(name);
        return r.arrayBuffer();
      })
      .then((data) => {
        if (signal.aborted) return;
        const files = unzipSync(new Uint8Array(data));
        for (const [key, count] of Object.entries(samples)) {
          for (let i = 0; i < count; i++) {
            const id = filename(key as Sample, i);
            if (files[id]) queue.set(id, files[id]);
          }
        }
        decode();
      })
      .catch(() => {
        loading.delete(name);
        retry.set(name, performance.now() + 15000);
      });
    loading.set(name, task);
    return task;
  }
  function start() {
    if (started || signal.aborted) return;
    started = true;
    void load("steps")
      .then(() => load("actions"))
      .then(() => load("forest"));
  }
  return {
    start,
    get(kind: Sample, index: number) {
      if (retry.size)
        for (const name of retry.keys())
          if (performance.now() >= retry.get(name)!) {
            retry.delete(name);
            void load(name);
          }
      return cache.get(filename(kind, index));
    },
    async wait(kind: Sample, index: number) {
      const id = filename(kind, index);
      if (cache.has(id) || signal.aborted) return;
      await new Promise<void>((resolve) => {
        const list = waiting.get(id) ?? new Set<() => void>();
        const timer = setTimeout(done, 2400);
        function done() {
          clearTimeout(timer);
          list.delete(done);
          if (!list.size) waiting.delete(id);
          resolve();
        }
        list.add(done);
        waiting.set(id, list);
        decode();
      });
    },
    dispose() {
      queue.clear();
      cache.clear();
      for (const id of waiting.keys()) ready(id);
    },
  };
}
