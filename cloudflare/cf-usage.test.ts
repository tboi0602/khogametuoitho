import { expect, it } from "vitest";
import { FREE, readUsage } from "./cf-usage";

const env = { CLOUDFLARE_ACCOUNT_ID: "b5cab019c32e6a90b99f7dee0984b3d3", TURN_ANALYTICS_API_TOKEN: "token" };
const now = new Date("2026-12-29T05:30:00Z");

/** Answers each dataset the way Cloudflare's GraphQL API does; `refuse` lists datasets that error. */
function fakeCloudflare(refuse: string[] = []) {
  const asked: string[] = [];
  const rows: Record<string, unknown[]> = {
    workersInvocationsAdaptive: [{ sum: { requests: 1200 } }, { sum: { requests: 300 } }],
    durableObjectsInvocationsAdaptiveGroups: [{ sum: { requests: 40 } }],
    durableObjectsStorageGroups: [{ max: { storedBytes: 2048 } }, { max: { storedBytes: 4096 } }],
    r2StorageAdaptiveGroups: [
      { max: { payloadSize: 100, metadataSize: 5 }, dimensions: { bucketName: "a" } },
      { max: { payloadSize: 300, metadataSize: 10 }, dimensions: { bucketName: "a" } },
      { max: { payloadSize: 50, metadataSize: 0 }, dimensions: { bucketName: "b" } },
    ],
    r2OperationsAdaptiveGroups: [
      { sum: { requests: 7 }, dimensions: { actionType: "PutObject" } },
      { sum: { requests: 3 }, dimensions: { actionType: "ListObjects" } },
      { sum: { requests: 50 }, dimensions: { actionType: "GetObject" } },
      { sum: { requests: 9 }, dimensions: { actionType: "DeleteObject" } },
    ],
    aiInferenceAdaptiveGroups: [{ sum: { totalNeurons: 812.5 } }],
    callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: 12_000_000_000 } }],
  };
  const fetcher = (async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: { account: string } };
    expect(variables.account).toBe(env.CLOUDFLARE_ACCOUNT_ID);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token");
    const dataset = Object.keys(rows).find(name => query.includes(name + "("))!;
    asked.push(dataset);
    if (refuse.includes(dataset)) return Response.json({ data: null, errors: [{ message: "not authorized for that account" }] });
    return Response.json({ data: { viewer: { accounts: [{ [dataset]: rows[dataset] }] } }, errors: null });
  }) as typeof fetch;
  return { fetcher, asked };
}

it("reads the whole account's usage against the free plan", async () => {
  const { fetcher } = fakeCloudflare();
  const usage = await readUsage(env, now, fetcher);
  const used = Object.fromEntries(usage.items.map(i => [i.id, i.used]));
  expect(usage.configured).toBe(true);
  expect(used).toEqual({ workers: 1500, "do-requests": 40, "do-storage": 4096, "r2-storage": 360, "r2-class-a": 10, "r2-class-b": 50, ai: 812.5, turn: 12_000_000_000 });
  expect(usage.items.find(i => i.id === "turn")!.limit).toBe(FREE.turnEgress);
  expect(usage.items.every(i => !i.error)).toBe(true);
});

it("blanks only the figures the token cannot read", async () => {
  const { fetcher } = fakeCloudflare(["aiInferenceAdaptiveGroups"]);
  const usage = await readUsage(env, now, fetcher);
  const ai = usage.items.find(i => i.id === "ai")!;
  expect(ai.used).toBeNull();
  expect(ai.error).toContain("Account Analytics: Read");
  expect(usage.items.filter(i => i.used !== null)).toHaveLength(7);
});

it("says so when the Worker has no Analytics token, without calling Cloudflare", async () => {
  const { fetcher, asked } = fakeCloudflare();
  const usage = await readUsage({ CLOUDFLARE_ACCOUNT_ID: env.CLOUDFLARE_ACCOUNT_ID }, now, fetcher);
  expect(usage.configured).toBe(false);
  expect(usage.items.every(i => i.used === null && i.error)).toBe(true);
  expect(asked).toEqual([]);
});
