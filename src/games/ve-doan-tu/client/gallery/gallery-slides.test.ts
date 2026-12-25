import { expect, it } from "vitest";
import { gallerySlides } from "./gallery-slides";
import type { DrawingRecord } from "./records";

const picture: DrawingRecord = {
  id: "a:0", matchId: "a", order: 0, group: 0, mode: "relay", groupLabel: "Từ của An",
  word: "gà", drawer: "Bình", ops: [], guess: "vịt", savedAt: 0,
};

it("shows a guess once when it is also the next prompt", () => {
  const slides = gallerySlides([picture, { ...picture, id: "a:1", word: "vịt", guess: "ngỗng" }]);
  expect(slides.map(s => s.kind === "text" ? s.text : s.heading))
    .toEqual(["gà", "Bình vẽ", "vịt", "Bình vẽ", "ngỗng"]);
});

it.each([undefined, 384])("shows the individual parts and final picture at the saved height %s", partHeight => {
  const slides = gallerySlides([{ ...picture, mode: "stitch", parts: [[], []], partHeight }]);
  expect(slides).toHaveLength(4);
  expect(slides[2]).toMatchObject({ kind: "drawing", lastOnly: true, partHeight: partHeight ?? 768 });
  expect(slides[3]).toMatchObject({ kind: "drawing", parts: [[], []], partHeight: partHeight ?? 768 });
  expect(slides[3]).not.toHaveProperty("lastOnly");
});
