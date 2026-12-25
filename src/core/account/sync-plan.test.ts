import { expect, it } from "vitest";
import { fingerprint, planSync } from "./sync-plan";

const agreed = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, fingerprint(value)]));

it("uploads what a guest had and takes the account's copy where both exist", () => {
  const plan = planSync({ mine: "a", both: "local" }, { both: "remote", theirs: "b" }, {});
  expect(plan.set).toEqual({ mine: "a" });
  expect(plan.writeLocal).toEqual({ both: "remote", theirs: "b" });
  expect(plan.remove).toEqual([]);
  expect(plan.removeLocal).toEqual([]);
});

it("follows the side that changed, including deletions", () => {
  const base = agreed({ edited: "1", gone: "1", elsewhere: "1", dropped: "1" });
  const plan = planSync(
    { edited: "2", elsewhere: "1", dropped: "1" },
    { edited: "1", gone: "1", elsewhere: "3" },
    base,
  );
  expect(plan.set).toEqual({ edited: "2" });
  expect(plan.remove).toEqual(["gone"]);
  expect(plan.writeLocal).toEqual({ elsewhere: "3" });
  expect(plan.removeLocal).toEqual(["dropped"]);
});

it("keeps this browser's copy when both sides changed, but not a deletion over an edit", () => {
  const plan = planSync({ both: "here" }, { both: "there", revived: "new" }, agreed({ both: "old", revived: "old" }));
  expect(plan.set).toEqual({ both: "here" });
  expect(plan.writeLocal).toEqual({ revived: "new" });
});

it("settles: a second run has nothing to do", () => {
  const first = planSync({ a: "1" }, { b: "2" }, {});
  const second = planSync({ a: "1", b: "2" }, { a: "1", b: "2" }, first.base);
  expect([second.set, second.remove, second.writeLocal, second.removeLocal]).toEqual([{}, [], {}, []]);
});
