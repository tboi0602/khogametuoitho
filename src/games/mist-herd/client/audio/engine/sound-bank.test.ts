import { readFileSync } from "node:fs";
import { expect, it, vi, afterEach } from "vitest";
import { soundBank } from "./sound-bank";
import samples from "./samples.json";
import type { Sample } from "../cues/cue";
afterEach(() => vi.unstubAllGlobals());
it("decodes all shipped samples in three prioritized downloads and releases the cache", async () => {
  const paths: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      paths.push(url.split("/").at(-1)!);
      return new Response(readFileSync("public" + url));
    }),
  );
  const decodeAudioData = vi.fn(async (data: ArrayBuffer) => ({
    length: data.byteLength,
  }));
  const controller = new AbortController();
  const bank = soundBank(
    { decodeAudioData } as unknown as AudioContext,
    controller.signal,
  );
  expect(paths).toEqual([]);
  bank.start();
  bank.start();
  await bank.wait("owl", 2);
  expect(paths).toEqual(["steps.pack", "actions.pack", "forest.pack"]);
  for (const [kind, count] of Object.entries(samples))
    for (let index = 0; index < count; index++) {
      await bank.wait(kind as Sample, index);
      expect(bank.get(kind as Sample, index)?.length).toBeGreaterThan(200);
    }
  expect(decodeAudioData).toHaveBeenCalledTimes(78);
  controller.abort();
  bank.dispose();
  expect(bank.get("grass", 0)).toBeUndefined();
});
it("cancels pending waits and skips later downloads when leaving a room", async () => {
  const fetcher = vi.fn(
    async (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_res, reject) =>
        signal.addEventListener("abort", () => reject(Error("cancelled"))),
      ),
  );
  vi.stubGlobal("fetch", fetcher);
  const controller = new AbortController();
  const bank = soundBank({} as AudioContext, controller.signal);
  bank.start();
  const pending = bank.wait("grass", 0);
  controller.abort();
  bank.dispose();
  await pending;
  expect(fetcher).toHaveBeenCalledTimes(1);
});
