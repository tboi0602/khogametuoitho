import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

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
  runInNewContext(source, { window, location: { href }, fetch, URL, Blob, Request, Response, TransformStream });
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
