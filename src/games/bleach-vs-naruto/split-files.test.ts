import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const selector = readFileSync("public/games/bleach-vs-naruto/player/selection.js", "utf8");
const source = readFileSync("public/games/bleach-vs-naruto/player/split-files.js", "utf8");
const href = "https://example.org/player/";
const movie = href + "launch.swf";

function simulate(lastPart = "cd", pack = "xyz") {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("parts.json")) return Response.json({ "launch.swf": [2, 4] });
    if (url.endsWith("portraits.json")) return Response.json({
      file: "portraits-0123456789abcdef.bin", size: 3, entries: { "hero.png": [1, 2] },
    });
    if (url.endsWith(".bin")) return new Response(pack);
    if (url.endsWith(".png")) return new Response("original");
    if (url.endsWith(".part0")) return new Response("ab");
    if (url.endsWith(".part1")) return new Response(lastPart);
    throw new Error(url);
  });
  const window = { fetch, TransformStream } as {
    fetch: typeof fetch;
    TransformStream: typeof TransformStream;
    loadGameFiles: (progress?: (loaded: number, total: number) => void) => Promise<void>;
  };
  runInNewContext(source, { prepareFightMovie: (movie: Blob) => movie, window, location: { href }, fetch, URL, Blob, Request, Response, TransformStream });
  return window;
}

it("assembles the SWF before launch and serves portraits by offset", async () => {
  const player = simulate();
  const progress = vi.fn();
  await player.loadGameFiles(progress);
  expect(progress).toHaveBeenLastCalledWith(4, 4);
  const response = await player.fetch(movie);
  expect(response.url).toBe(movie);
  expect(response.headers.get("content-length")).toBe("4");
  expect(await response.text()).toBe("abcd");
  expect(await (await player.fetch(href + "assets/face/hero.png")).text()).toBe("yz");
});

it("rejects truncated movies before starting Ruffle", async () => {
  await expect(simulate("c").loadGameFiles()).rejects.toThrow("Incomplete game file");
});

it("uses individual images if the archive is truncated", async () => {
  const player = simulate("cd", "x");
  await player.loadGameFiles();
  expect(await (await player.fetch(href + "assets/face/hero.png")).text()).toBe("original");
});

it("checks the bundled selector layout and applies input restrictions only online", async () => {
  const patch = runInNewContext(selector + "\nprepareFightMovie", { Blob, Response, DecompressionStream }) as
    (source: Blob, mode: string) => Promise<Blob>;
  const root = "public/games/bleach-vs-naruto/player/";
  const original = new Blob([0, 1, 2].map(i => readFileSync(root + "launch.swf.part" + i)));
  const originalSize = Buffer.from(await original.slice(0, 8).arrayBuffer()).readUInt32LE(4);
  for (const mode of ["host", "guest", "local"]) {
    const movie = await patch(original, mode);
    const bytes = Buffer.from(await movie.slice(0, 370000).arrayBuffer());
    expect(bytes.toString("ascii", 0, 3)).toBe("FWS");
    expect(bytes.readUInt32LE(4)).toBe(movie.size);
    const base = 8 + 9; // header and GameCtrl teardown trace
    const added = bytes[base + 216980 - 1] - 85;
    expect(added).toBe(mode === "local" ? 0 : 31);
    const clipOffset = base + 282492 + added;
    expect(bytes[clipOffset + 2]).toBe(0x60);
    const clipExtra = bytes[clipOffset - 1] - 56;
    expect(clipExtra).toBeGreaterThan(0);
    expect(bytes[base + 366241 + added + clipExtra + 2]).toBe(0x60);
    expect(bytes.readUInt32LE(8 + 711)).toBe(397932 + movie.size - originalSize);
    for (const [start, p1, p2] of [[215734, 2, 62], [215866, 2, 61], [217559 + added, 66, 329]]) {
      expect(bytes[base + start + p1]).toBe(mode === "guest" ? 0x27 : 0x60);
      expect(bytes[base + start + p2]).toBe(mode === "host" ? 0x27 : 0x60);
    }
    expect(bytes[base + 217559 + added + 592]).toBe(mode === "guest" ? 0x27 : 0x60);
  }
}, 15000);
