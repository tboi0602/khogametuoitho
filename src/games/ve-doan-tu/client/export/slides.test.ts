import { expect, it } from "vitest";
import { albumSize } from "./album-image";
import { chainSlides, fileName, stitchSlides, type Slide } from "./slides";

it("tells a notebook in order: word, drawing, guess", () => {
  const slides = chainSlides({ ownerId: "a", entries: [
    { kind: "text", playerId: "a", text: "mèo", skipped: false },
    { kind: "drawing", playerId: "b", id: "0:1", total: 1 },
    { kind: "text", playerId: "c", text: "", skipped: true },
  ] }, (id) => id.toUpperCase(), () => [["c"]]);
  expect(slides).toEqual([
    { kind: "text", heading: "Từ gốc của A", text: "mèo" },
    { kind: "drawing", heading: "B vẽ", parts: [[["c"]]] },
    { kind: "text", heading: "C đoán", text: "(bỏ lượt đoán)" },
  ]);
});

it("shows a stitched picture whole, and part by part in a video", () => {
  const chain = { ownerId: "a", entries: [
    { kind: "text" as const, playerId: "a", text: "rồng", skipped: false },
    { kind: "drawing" as const, playerId: "a", id: "0:1", total: 1 },
    { kind: "drawing" as const, playerId: "b", id: "0:2", total: 1 },
    { kind: "drawing" as const, playerId: "a", id: "0:3", total: 1 },
  ] };
  const slides = (video: boolean) => stitchSlides(chain, (id) => id.toUpperCase(), () => [["c"]], video);
  expect(slides(false)).toMatchObject([{ text: "rồng" }, { heading: "A, B", parts: [[["c"]], [["c"]], [["c"]]] }]);
  expect(slides(true).map((s) => s.heading)).toEqual(["Từ khoá của A", "A vẽ phần 1", "B vẽ phần 2", "A vẽ phần 3", "A, B"]);
  const { width, height, scale } = albumSize(Array.from({ length: 10 }, () => slides(false)));
  expect(width * height * scale * scale).toBeLessThanOrEqual(16_000_001);
});

it("keeps a full ten-player album within phone canvas limits", () => {
  const column: Slide[] = Array.from({ length: 10 }, (_, i) =>
    i % 2 ? { kind: "drawing", heading: "", parts: [[]] } : { kind: "text", heading: "", text: "" });
  const { width, height, scale } = albumSize(Array.from({ length: 10 }, () => column));
  expect(width * height * scale * scale).toBeLessThanOrEqual(16_000_001);
});

it("makes plain file names", () => {
  expect(fileName("Từ của Đăng / 1", "png")).toBe("ve-doan-tu-tu-cua-dang-1.png");
  expect(fileName("🎨", "webm")).toBe("ve-doan-tu-tranh.webm");
});
