import { expect, it } from "vitest";
import { defaultRulesConfig, normalizeMatch, rulesSchema } from "./match-settings";

it("defaults unrecognized room values and preserves allowed selections", () => {
  expect(normalizeMatch(null)).toEqual(defaultRulesConfig);
  expect(normalizeMatch({ duration: "99999", health: -1 })).toEqual(defaultRulesConfig);
  const rules = { duration: "-1", health: "200" };
  expect(rulesSchema.normalize(rules)).toEqual(rules);
  expect(normalizeMatch({ duration: "90" })).toEqual({ duration: "90", health: "100" });
});
