import { expect, it } from "vitest";
import { arenas, soloConfig } from "./mode";

it("opens SOLO with the default arena for old courses, missing or invalid settings", () => {
  for (const map of ["cloud", "practice", "relay", "glacier", "invalid", null]) {
    expect(soloConfig({ map, resume: {}, recoverRun: "old" })).toEqual({
      mode: "solo",
      map: "sky-ruins",
      maxHp: 100,
      target: 3,
    });
  }
  expect(soloConfig(null)).toEqual({ mode: "solo", map: "sky-ruins", maxHp: 100, target: 3 });
});

it.each(arenas)("retains $name on replay and discards obsolete data", ({ id: map }) => {
  expect(soloConfig({ mode: "solo", map, maxHp: 500, target: 7, crew: {} })).toEqual({
    mode: "solo",
    map,
    maxHp: 500,
    target: 7,
  });
});

it.each([0, -1, 150, 5000, "500", null])("defaults unsupported HP %s to 100", (maxHp) => {
  expect(soloConfig({ maxHp }).maxHp).toBe(100);
});

it.each([0, 1.5, -1, 11, "5", null])("defaults invalid win target %s to 3", (target) => {
  expect(soloConfig({ target }).target).toBe(3);
});
