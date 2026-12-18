import { describe, expect, it } from "vitest";
import { fold, isCloseGuess, matchesWord } from "./guess";

describe("ve-doan-tu guess matching", () => {
  it("folds Vietnamese diacritics, đ, punctuation and whitespace", () => {
    expect(fold("  Phở   Bò!! ")).toBe("pho bo");
    expect(fold("Đèn Ông Sao")).toBe("den ong sao");
  });

  it("matches exact words and aliases regardless of accents or case", () => {
    expect(matchesWord("pho bo", "phở bò")).toBe(true);
    expect(matchesWord("CHA GIO", "nem rán", ["chả giò"])).toBe(true);
    expect(matchesWord("bun bo", "phở bò")).toBe(false);
  });

  it("detects 1-character close guesses only for words of length >= 5", () => {
    expect(isCloseGuess("banh chun", "bánh chưng")).toBe(true);
    expect(isCloseGuess("banh chung", "bánh chưng")).toBe(false); // exact is not "close"
    expect(isCloseGuess("con mo", "con mèo")).toBe(true);
    expect(isCloseGuess("ga", "cá")).toBe(false); // too short
  });
});
