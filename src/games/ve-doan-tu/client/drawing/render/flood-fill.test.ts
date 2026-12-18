import { describe, expect, it } from "vitest";
import { floodFillPixels } from "./flood-fill";

function makeBlank(w: number, h: number, rgb: [number, number, number] = [255, 255, 255]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe("ve-doan-tu flood fill", () => {
  it("fills inside a closed black rectangle without leaking outside", () => {
    const w = 16;
    const h = 16;
    const data = makeBlank(w, h);
    // Draw a 1px black border around [3..12] x [3..12]
    for (let i = 3; i <= 12; i++) {
      for (const [x, y] of [[i, 3], [i, 12], [3, i], [12, i]]) {
        const p = (y * w + x) * 4;
        data[p] = 0;
        data[p + 1] = 0;
        data[p + 2] = 0;
      }
    }

    const changed = floodFillPixels(data, w, h, 7, 7, [229, 57, 53], 32);
    expect(changed).toBe(true);

    // Inside pixel is red
    const inside = (7 * w + 7) * 4;
    expect([data[inside], data[inside + 1], data[inside + 2]]).toEqual([229, 57, 53]);

    // Outside corner stays white
    expect([data[0], data[1], data[2]]).toEqual([255, 255, 255]);
  });

  it("returns false when clicking on a pixel already matching the fill color", () => {
    const data = makeBlank(8, 8, [30, 136, 229]);
    expect(floodFillPixels(data, 8, 8, 4, 4, [30, 136, 229])).toBe(false);
  });
});
