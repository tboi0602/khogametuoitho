import { describe, expect, it } from "vitest";
import { applyDelta, sliceDelta } from "./op-log";

describe("ve-doan-tu op-log delta sync", () => {
  it("slices unseen suffix and applies idempotently on duplicates", () => {
    const hostLog = ["a", "b", "c", "d"];
    const d1 = sliceDelta(hostLog, 0);
    const r1 = applyDelta<string>([], d1);
    expect(r1).toEqual({ next: ["a", "b", "c", "d"], needsResync: false });

    // Re-applying overlapping delta does not duplicate items
    const dDup = sliceDelta(hostLog, 2);
    const rDup = applyDelta(r1.next, dDup);
    expect(rDup.next).toBe(r1.next);
    expect(rDup).toEqual({ next: ["a", "b", "c", "d"], needsResync: false });
  });

  it("requests resync when a packet gap is detected", () => {
    const r = applyDelta(["a"], { base: 3, items: ["d"], total: 4 });
    expect(r.needsResync).toBe(true);
  });

  it("resets cleanly on new turn when total shrinks", () => {
    const r = applyDelta(["a", "b", "c"], { base: 0, items: ["x"], total: 1 });
    expect(r).toEqual({ next: ["x"], needsResync: false });
  });
});
