import { afterEach, describe, expect, it, vi } from "vitest";
import { createTurnBudgetGuard, readTurnBudget } from "./turn-budget";

const env = { CLOUDFLARE_ACCOUNT_ID: "a".repeat(32), TURN_ANALYTICS_API_TOKEN: "private-token" };
const now = new Date("2026-12-06T06:00:00Z");
function reply(bytes: number) {
  return Response.json({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: bytes } }] }] } } });
}
afterEach(() => vi.unstubAllGlobals());

describe("TURN cost protection", () => {
  it.each([
    [799_999_999_999, false, false],
    [800_000_000_000, true, false],
    [899_999_999_999, true, false],
    [900_000_000_000, true, true],
    [1_100_000_000_000, true, true],
  ])("enforces decimal GB boundaries at %s bytes", async (bytes, warning, blocked) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(bytes)));
    expect(await readTurnBudget(env, now)).toMatchObject({ egressBytes: bytes, warning, blocked });
    const request = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(request.variables).toEqual({ account: env.CLOUDFLARE_ACCOUNT_ID, from: "2026-12-01", to: "2026-12-06" });
    expect(request.query).not.toContain("keyId");
  });
  it.each([
    {}, { errors: [{ message: "denied" }] },
    { data: { viewer: { accounts: [] } } },
    { data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: -1 } }] }] } } },
    { data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: {} }] }] } } },
  ])("rejects incomplete/invalid Analytics instead of assuming zero", async body => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
    await expect(readTurnBudget(env, now)).rejects.toThrow();
  });
  it("accepts an empty aggregate only for a valid account/dataset", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [] }] } } })));
    expect((await readTurnBudget(env, now)).egressBytes).toBe(0);
  });
  it("deduplicates concurrent lookups but never uses expired data on errors", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(reply(42)));
    vi.stubGlobal("fetch", fetchMock);
    const guard = createTurnBudgetGuard();
    await Promise.all([guard(env, now), guard(env, now)]);
    await guard(env, new Date(now.getTime() + 59_999));
    expect(fetchMock).toHaveBeenCalledOnce();
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(guard(env, new Date(now.getTime() + 60_000))).rejects.toThrow();
    await expect(guard(env, new Date(now.getTime() + 60_001))).rejects.toThrow();
  });
  it("refreshes at UTC month rollover, and when token or account changes", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(reply(0)));
    vi.stubGlobal("fetch", fetchMock);
    const guard = createTurnBudgetGuard();
    await guard(env, new Date("2026-12-31T23:59:59Z"));
    expect((await guard(env, new Date("2027-01-01T00:00:00Z"))).month).toBe("2027-01");
    await guard({ ...env, TURN_ANALYTICS_API_TOKEN: "new-token" }, now);
    await guard({ ...env, CLOUDFLARE_ACCOUNT_ID: "b".repeat(32) }, now);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
