import { expect, it } from "vitest";
import { encodeWav } from "./wav";

it("writes a mono 16-bit header and clamps samples", () => {
  const view = new DataView(encodeWav(new Float32Array([0, 1, -1, 2]), 16000));
  expect(String.fromCharCode(...new Uint8Array(view.buffer, 0, 4))).toBe("RIFF");
  expect(view.getUint32(24, true)).toBe(16000);
  expect(view.getUint32(40, true)).toBe(8);
  expect([0, 1, 2, 3].map(i => view.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32768, 32767]);
});

it("interleaves stereo samples", () => {
  const view = new DataView(encodeWav([new Float32Array([1, 0]), new Float32Array([-1, 0.5])], 32000));
  expect(view.getUint16(22, true)).toBe(2);
  expect(view.getUint32(28, true)).toBe(128000);
  expect(view.getUint32(40, true)).toBe(8);
  expect([0, 1, 2, 3].map(i => view.getInt16(44 + i * 2, true))).toEqual([32767, -32768, 0, 16383]);
});
