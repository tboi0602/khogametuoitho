import { expect, it } from "vitest";
import { speechCuts } from "./speech-audio";

it("cuts long sound at a quiet moment, never past the piece limit", () => {
  const rate = 100;
  const samples = new Float32Array(rate * 300).fill(0.5);
  // A pause just before the 2-minute mark, and one before the 4-minute mark.
  samples.fill(0, rate * 112, rate * 113);
  samples.fill(0, rate * 230, rate * 231);
  const cuts = speechCuts(samples, rate, 120, 15);
  expect(cuts).toHaveLength(3);
  expect(cuts[1] / rate).toBeGreaterThanOrEqual(112);
  expect(cuts[1] / rate).toBeLessThan(113);
  expect(cuts[2] / rate).toBeGreaterThanOrEqual(230);
  expect(cuts[2] / rate).toBeLessThan(231);
  for (let i = 1; i < cuts.length; i++) expect(cuts[i] - cuts[i - 1]).toBeLessThanOrEqual(120 * rate);
  expect(samples.length - cuts[cuts.length - 1]).toBeLessThanOrEqual(120 * rate);
});

it("keeps a short clip as one piece", () => {
  expect(speechCuts(new Float32Array(100 * 90), 100)).toEqual([0]);
});
