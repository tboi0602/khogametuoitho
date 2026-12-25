import { describe, expect, it } from "vitest";
import { buildMask, computeHintSchedule, maxRevealable, pickRevealIndex } from "./hints";

describe("ve-doan-tu hints", () => {
  it("keeps word breaks and masks each unrevealed letter", () => {
    expect(buildMask("xin chào", new Set())).toBe("___ ____");
    expect(buildMask("bánh mì", new Set([0, 5]))).toBe("b___ m_");
  });

  it("caps revealable letters to floor(letters / 3)", () => {
    expect(maxRevealable("cá", 3)).toBe(0);
    expect(maxRevealable("bánh mì", 3)).toBe(2);
    expect(maxRevealable("bánh chưng", 2)).toBe(2);
  });

  it("never picks spaces or already-revealed indices", () => {
    const word = "a b c";
    const revealed = new Set<number>();
    for (let i = 0; i < 3; i++) {
      const idx = pickRevealIndex(word, revealed, () => 0);
      expect(idx).not.toBeNull();
      expect(word[idx!]).not.toBe(" ");
      expect(revealed.has(idx!)).toBe(false);
      revealed.add(idx!);
    }
    expect(pickRevealIndex(word, revealed, () => 0)).toBeNull();
  });

  it("schedules 2 hints at 50% and 75% elapsed", () => {
    expect(computeHintSchedule(1000, 80_000, 2)).toEqual([41_000, 61_000]);
  });
});
