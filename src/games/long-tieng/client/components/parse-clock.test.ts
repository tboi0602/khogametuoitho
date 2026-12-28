import { expect, it } from "vitest";
import { parseClock } from "./parse-clock";

it("reads seconds and minute:second times, with a dot or a comma", () => {
  expect(parseClock("12.5")).toBe(12.5);
  expect(parseClock("12,5")).toBe(12.5);
  expect(parseClock("0:12.5")).toBe(12.5);
  expect(parseClock(" 1:02 ")).toBe(62);
  expect(parseClock("75")).toBe(75);
});

it("refuses text that is not a time", () => {
  expect(parseClock("")).toBeNull();
  expect(parseClock("abc")).toBeNull();
  expect(parseClock("1:75")).toBeNull();
  expect(parseClock("-3")).toBeNull();
});
