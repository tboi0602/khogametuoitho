import { expect, it } from "vitest";
import { albumSize } from "./album-image";
import { chainSlides, fileName, type Slide } from "./slides";

it("tells a notebook in order: word, drawing, guess", () => {
  const slides = chainSlides({ ownerId: "a", entries: [
    { kind: "text", playerId: "a", text: "mèo", skipped: false },
    { kind: "drawing", playerId: "b", id: "0:1", total: 1 },
    { kind: "text", playerId: "c", text: "", skipped: true },
  ] }, (id) => id.toUpperCase(), () => [["c"]]);
  expect(slides).toEqual([
    { kind: "text", heading: "Từ gốc của A", text: "mèo" },
    { kind: "drawing", heading: "B vẽ", ops: [["c"]] },
    { kind: "text", heading: "C đoán", text: "(bỏ lượt đoán)" },
  ]);
});

it("keeps a full ten-player album within phone canvas limits", () => {
  const column: Slide[] = Array.from({ length: 10 }, (_, i) =>
    i % 2 ? { kind: "drawing", heading: "", ops: [] } : { kind: "text", heading: "", text: "" });
  const { width, height, scale } = albumSize(Array.from({ length: 10 }, () => column));
  expect(width * height * scale * scale).toBeLessThanOrEqual(16_000_001);
});

it("makes plain file names", () => {
  expect(fileName("Từ của Đăng / 1", "png")).toBe("ve-doan-tu-tu-cua-dang-1.png");
  expect(fileName("🎨", "webm")).toBe("ve-doan-tu-tranh.webm");
});
