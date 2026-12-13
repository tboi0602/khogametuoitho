import { expect, it } from "vitest";
import { createRenderQuality } from "./render-quality";

it("ignores background gaps, reduces prolonged slow frames and recovers cautiously", () => {
  const quality = createRenderQuality();
  expect(quality(5000)).toBe(1);
  for (let i=1; i<50; i++) expect(quality(5000 + 40*i)).toBe(1);
  expect(quality(7000)).toBe(0.75);
  for (let i=1; i<625; i++) expect(quality(7000 + 16*i)).toBe(0.75);
  expect(quality(17000)).toBe(1);
});
