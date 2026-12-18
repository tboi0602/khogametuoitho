import { expect, it } from "vitest";
import { blank, validSkin, decode } from "../../logic/paint/skin";
import { brush } from "./brush";
it("clears ink, sequence and undo history for a fresh match",()=>{
  const ink=brush();ink.fill(0xff0000);ink.fill(0x00ff00);
  ink.reset();ink.undo();
  expect(ink.skin).toBe(blank);expect(ink.seq).toBe(0);
  ink.fill(0x123456);expect(ink.seq).toBe(1);
});
it("stores continuous strokes with arbitrary RGB and restores the previous layer", () => {
  const ink = brush();
  ink.remember();
  ink.dab({ x: 0.1, y: 0.45, z: 0 }, 0x3495ef, 21);
  ink.dab({ x: 0.13, y: 0.45, z: 0 }, 0x3495ef, 21);
  expect(validSkin(ink.skin)).toBe(true);
  expect(ink.skin.split(".")).toHaveLength(2);
  expect(decode(ink.skin, 16).x).toBeCloseTo(0.1, 3);
  ink.undo();
  expect(ink.skin).toBe(blank);
  ink.fill(0x123456);
  expect(ink.skin).toBe("123456");
});
