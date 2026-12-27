import { expect, it } from "vitest";
import { arenas, soloConfig } from "./mode";

it("normalizes orchard settings independently and retains zero dogs and rescue mode", () => {
  const config = soloConfig({ map: "mango-orchard", orchard: {
    duration: 90, goal: 15, width: 96, keepers: 2, dogs: 0, jail: 0,
  }});
  expect(soloConfig(config)).toEqual(config);
  expect(config.orchard).toEqual({ duration: 90, goal: 15, width: 96, keepers: 2, dogs: 0, jail: 0 });
  expect(soloConfig({ orchard: { duration: -1, goal: "3", width: 1000000, keepers: 8, dogs: -1, jail: -1 } }).orchard)
    .toEqual({ duration: 150, goal: 8, width: 80, keepers: 1, dogs: 1, jail: 0 });
});

it("opens SOLO with the default arena for old courses, missing or invalid settings", () => {
  for (const map of ["cloud", "practice", "relay", "glacier", "invalid", null]) {
    expect(soloConfig({ map, resume: {}, recoverRun: "old" })).toEqual({
      mode: "solo",
      map: "sky-ruins",
      maxHp: 100,
      target: 3,
      policeCount: 1,
      paintings: 4,
      heistDuration: 210,
      minSimilarity: 30,
      npcCount: 15,
      museumSize: "medium",
    });
  }
  expect(soloConfig(null)).toEqual({
    mode: "solo",
    map: "sky-ruins",
    maxHp: 100,
    target: 3,
    policeCount: 1,
    paintings: 4,
    heistDuration: 210,
    minSimilarity: 30,
    npcCount: 15,
    museumSize: "medium",
  });
});

it.each(arenas)("retains $name on replay and discards obsolete data", ({ id: map }) => {
  expect(
    soloConfig({
      mode: "solo",
      map,
      maxHp: 500,
      target: 7,
      policeCount: 5,
      paintings: 7,
      heistDuration: 420,
      minSimilarity: 45,
      npcCount: 24,
      museumSize: "large",
      crew: {},
    }),
  ).toEqual({
    mode: "solo",
    map,
    maxHp: 500,
    target: 7,
    policeCount: 5,
    paintings: 7,
    heistDuration: 420,
    minSimilarity: 45,
    npcCount: 24,
    museumSize: "large",
  });
});

it.each([0, -1, 150, 5000, "500", null])("defaults unsupported HP %s to 100", (maxHp) => {
  expect(soloConfig({ maxHp }).maxHp).toBe(100);
});

it.each([0, 1.5, -1, 11, "5", null])("defaults invalid win target %s to 3", (target) => {
  expect(soloConfig({ target }).target).toBe(3);
});

it.each([0, 10, 1.5, -1, "2", null])("defaults invalid policeCount %s to 1", (policeCount) => {
  expect(soloConfig({ policeCount }).policeCount).toBe(1);
});

it.each([0, 13, 2.5, -1, "4", null])("defaults invalid paintings goal %s to 4", (paintings) => {
  expect(soloConfig({ paintings }).paintings).toBe(4);
});

it.each([0, 29, 1801, 120.5, -60, "180", null])("defaults invalid heistDuration %s to 210", (heistDuration) => {
  expect(soloConfig({ heistDuration }).heistDuration).toBe(210);
});

it.each([0, 9, 96, 30.5, -10, "30", null])("defaults invalid minSimilarity %s to 30", (minSimilarity) => {
  expect(soloConfig({ minSimilarity }).minSimilarity).toBe(30);
});

it.each([0, 3, 31, 12.5, -5, "15", null])("defaults invalid npcCount %s to map default", (npcCount) => {
  expect(soloConfig({ npcCount, museumSize: "small" }).npcCount).toBe(10);
  expect(soloConfig({ npcCount, museumSize: "medium" }).npcCount).toBe(15);
  expect(soloConfig({ npcCount, museumSize: "large" }).npcCount).toBe(20);
});

it.each(["xl", "tiny", 123, null])("defaults invalid museumSize %s to medium", (museumSize) => {
  expect(soloConfig({ museumSize }).museumSize).toBe("medium");
});
