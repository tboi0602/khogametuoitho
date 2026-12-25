import { describe, expect, it } from "vitest";
import { ANIMALS, animalFor, FALLBACK_ANIMAL, initialOf } from "./animals";

describe("ve-doan-tu animal avatars", () => {
  it("picks the animal from the first letter, ignoring Vietnamese marks", () => {
    expect(animalFor("Buê").label).toBe("Bò");
    expect(animalFor("TT").label).toBe("Thỏ");
    expect(initialOf("ánh")).toBe("A");
    expect(initialOf("Ước")).toBe("U");
    expect(initialOf("đạt")).toBe("Đ");
    expect(animalFor("Đạt")).not.toBe(animalFor("Dũng"));
  });

  it("skips leading digits and symbols, and falls back without a Latin letter", () => {
    expect(animalFor("  123 mai").label).toBe("Mèo");
    for (const name of ["", "99", "🔥🔥", "小明"]) expect(animalFor(name)).toBe(FALLBACK_ANIMAL);
  });

  it("covers every letter from A to Z plus Đ with a different animal", () => {
    const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Đ"];
    expect(new Set(letters.map((letter) => ANIMALS[letter]?.label)).size).toBe(27);
  });
});
