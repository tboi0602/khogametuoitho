import { expect, it } from "vitest";
import { bitrateFor, cropFor, editProblems, keepsEverything } from "./clip-edit";

it("frames a crop of the chosen shape inside the video", () => {
  expect(cropFor(1920, 1080, null, 1)).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
  expect(cropFor(1920, 1080, 1, 1)).toEqual({ x: 420, y: 0, width: 1080, height: 1080 });
  expect(cropFor(1920, 1080, 9 / 16, 1, 0)).toMatchObject({ x: 0, height: 1080 });
  // Zoomed in twice and pushed past the edge: half the size, kept inside.
  expect(cropFor(1920, 1080, 16 / 9, 2, 1, 1)).toEqual({ x: 960, y: 540, width: 960, height: 540 });
});

it("checks the cut against the 5-minute limit", () => {
  const crop = { x: 0, y: 0, width: 1280, height: 720 };
  expect(editProblems({ start: 10, end: 250, crop }, 600)).toEqual([]);
  expect(editProblems({ start: 0, end: 400, crop }, 600)[0]).toContain("dưới 5 phút");
  expect(editProblems({ start: 5, end: 5.5, crop }, 600)[0]).toContain("ít nhất 1 giây");
  expect(keepsEverything({ start: 0, end: 90, crop }, 90, 1280, 720)).toBe(true);
  expect(keepsEverything({ start: 3, end: 90, crop }, 90, 1280, 720)).toBe(false);
});

it("lowers the bitrate so a 5-minute clip still fits the upload limit", () => {
  const limit = 95 * 1024 * 1024;
  expect(bitrateFor(60, limit)).toBe(3_000_000);
  const five = bitrateFor(300, limit);
  expect((five + 128_000) * 300 / 8).toBeLessThan(limit);
  expect(five).toBeGreaterThan(1_500_000);
});
