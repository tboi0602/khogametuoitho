import { afterEach, expect, it, vi } from "vitest";
import { clipFileName, packClipFile, readClipFile } from "./clip-file";

afterEach(() => vi.unstubAllGlobals());

const pack = {
  language: "en", roles: [{ id: "r1", name: "Cáo" }],
  lines: [{ id: "l1", start: 1, end: 2.5, text: "Hi", vi: "Chào", role: "r1" }],
  video: { key: "dub/0000000000/000000000000000000000000/video.mp4", duration: 20, width: 1280, height: 720 },
};

it("packs a clip with its music into one file and opens it again", async () => {
  vi.stubGlobal("fetch", async (url: string) => url.endsWith("/video")
    ? new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "video/webm" } })
    : new Response(new Uint8Array([0x49, 0x44, 0x33, 9]), { headers: { "Content-Type": "audio/mpeg" } }));
  const blob = await packClipFile("Cảnh kho báu", pack, "/clips/x/video", "/clips/x/music");
  const opened = await readClipFile(new File([blob], clipFileName("Cảnh kho báu")));
  expect(clipFileName("Cảnh kho báu")).toBe("canh-kho-bau.longtieng.zip");
  expect(opened.title).toBe("Cảnh kho báu");
  expect(opened.pack.lines).toEqual(pack.lines);
  expect(opened.pack.roles).toEqual(pack.roles);
  expect(opened.video.type).toBe("video/webm");
  expect([...new Uint8Array(await opened.video.arrayBuffer())]).toEqual([1, 2, 3]);
  expect([...new Uint8Array(await opened.music!.arrayBuffer())]).toEqual([0x49, 0x44, 0x33, 9]);
});

it("refuses a ZIP that is not a Lồng Tiếng file", async () => {
  const { zipSync, strToU8 } = await import("fflate");
  const other = new File([zipSync({ "readme.txt": strToU8("hi") }) as Uint8Array<ArrayBuffer>], "other.zip");
  await expect(readClipFile(other)).rejects.toThrow("không phải gói Lồng Tiếng");
});
