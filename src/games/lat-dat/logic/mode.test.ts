import { expect, it } from "vitest";
import { arenas, soloConfig } from "./mode";

it("normalizes orchard settings independently and retains zero dogs and rescue mode", () => {
  const config = soloConfig({ map: "mango-orchard", orchard: {
    duration: 90, goal: 15, width: 96, keepers: 2, dogs: 0, jail: 0,
  }});
  expect(soloConfig(config)).toEqual(config);
  expect(config.orchard).toEqual({ duration: 90, goal: 15, width: 96, keepers: 2, dogs: 0, jail: 0 });
  expect(soloConfig({ orchard: { duration: -1, goal: "3", width: 1000000, keepers: 10, dogs: -1, jail: -1 } }).orchard)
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
      policeSpeedBonus: 15,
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
    policeSpeedBonus: 15,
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
      policeSpeedBonus: 23,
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
    policeSpeedBonus: 23,
    paintings: 7,
    heistDuration: 420,
    minSimilarity: 45,
    npcCount: 24,
    museumSize: "large",
  });
});

it.each([0, -1, 1.5, 10001, "500", null])("defaults unsupported HP %s to 100", (maxHp) => {
  expect(soloConfig({ maxHp }).maxHp).toBe(100);
});

it.each([0, 1.5, -1, 101, "5", null])("defaults invalid win target %s to 3", (target) => {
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

it("keeps custom room numbers across modes and validates them independently", () => {
  const config = soloConfig({
    target: 14, maxHp: 370, train: { duration: 202, revive: 7 },
    bomb: { duration: 8, count: 6, speedBonus: 42, stunSeconds: 1.2, size: "small" },
    orchard: { goal: 27, duration: 77, keepers: 6, dogs: 7, width: 81, jail: 14 },
  });
  expect(config).toMatchObject({
    target: 14, maxHp: 370, train: { duration: 202, revive: 7 },
    bomb: { duration: 8, count: 6, speedBonus: 42, stunSeconds: 1.2, size: "small" },
    orchard: { goal: 27, duration: 77, keepers: 6, dogs: 7, width: 81, jail: 14 },
  });
  expect(soloConfig(config)).toEqual(config);
  expect(soloConfig({bomb:{count:10, speedBonus:-5, duration:0},train:{duration:1, revive:1.5}})).toMatchObject({
    bomb: { count:1, speedBonus:30, duration:0 }, train:{duration:180, revive:10},
  });
});

it("validates quarry stun seconds independently of the bomb timer", () => {
  for (const stunSeconds of [0, 0.1, 2.5, 10]) expect(soloConfig({ bomb: { stunSeconds } }).bomb?.stunSeconds).toBe(stunSeconds);
  for (const stunSeconds of [undefined, -1, 1.25, "2", Infinity, 11]) {
    expect(soloConfig({ bomb: { stunSeconds } }).bomb?.stunSeconds).toBe(1.5);
  }
});
