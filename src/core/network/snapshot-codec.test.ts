import { expect, it } from "vitest";
import { compressSnapshot, readPacket } from "./snapshot-codec";

it("round trips independent snapshots and chunked subarrays without losing Unicode", () => {
  const raw = new TextEncoder().encode(JSON.stringify({ name: "Người chơi 🚀", board: Array(4000).fill(null) }));
  const packet = compressSnapshot(raw);
  expect(packet.length).toBeLessThan(raw.length / 2);
  const chunk = new Uint8Array(packet.length + 4);
  chunk.set(packet, 4);
  expect(readPacket(chunk.subarray(4))).toEqual(raw);
  expect(readPacket(packet.buffer)).toEqual(raw);
});
it("keeps small messages as JSON and rejects invalid lengths", () => {
  const raw = new TextEncoder().encode('{"type":"READY"}');
  expect(compressSnapshot(raw)).toBe(raw);
  expect(readPacket(raw.buffer)).toEqual(raw);
  expect(() => readPacket(new Uint8Array([255,255,255,255,255]))).toThrow();
  expect(() => readPacket(new Uint8Array([255,0,0,1,0,3,0]))).toThrow();
});
