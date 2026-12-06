import { afterEach, describe, expect, it, vi } from "vitest";
import { getTurnCredentials } from "../../server/turn-credentials";
import { beforeEach } from "vitest";
import worker from "../../../cloudflare/worker";

const env = { TURN_KEY_ID: "test-key", TURN_KEY_API_TOKEN: "server-secret", CLOUDFLARE_ACCOUNT_ID: "a".repeat(32), TURN_ANALYTICS_API_TOKEN: "analytics-secret" };
let sequence = 0;
beforeEach(() => { env.TURN_ANALYTICS_API_TOKEN = `analytics-secret-${sequence++}`; });
function providerFetch(provider: typeof fetch, bytes = 0) {
  return vi.fn((...args: Parameters<typeof fetch>) => String(args[0]).includes("/graphql")
    ? Promise.resolve(Response.json({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: bytes } }] }] } } }))
    : provider(...args));
}
afterEach(() => vi.unstubAllGlobals());

describe("Cloudflare TURN credentials", () => {
  it("fails when secrets are missing without contacting the provider", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await getTurnCredentials({})).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requests expiring credentials without exposing the key", async () => {
    const fetchMock = providerFetch(vi.fn().mockResolvedValue(Response.json({ iceServers: [
      { urls: ["stun:stun.cloudflare.com:3478"] },
      { urls: ["turn:turn.cloudflare.com:3478?transport=udp", "turns:turn.cloudflare.com:443?transport=tcp"], username: "u", credential: "p", secret: "server-secret" },
    ] }, { status: 201 })));
    vi.stubGlobal("fetch", fetchMock);
    const response = await getTurnCredentials(env);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("server-secret");
    expect(fetchMock).toHaveBeenCalledWith("https://rtc.live.cloudflare.com/v1/turn/keys/test-key/credentials/generate-ice-servers", expect.objectContaining({
      method: "POST", headers: { Authorization: "Bearer server-secret", "Content-Type": "application/json" }, body: '{"ttl":1800}', redirect: "manual",
    }));
  });
  it("handles provider errors without leaking secrets", async () => {
    vi.stubGlobal("fetch", providerFetch(vi.fn().mockRejectedValue(new Error("Bearer server-secret"))));
    const response = await getTurnCredentials(env);
    expect(response.status).toBe(502);
    expect(await response.text()).toBe('{"error":"TURN_UNAVAILABLE"}');
  });
  it("rejects unauthorized, malformed and STUN-only responses", async () => {
    for (const reply of [new Response(null, { status: 401 }), Response.json({ iceServers: [{ urls: "stun:stun.example.com" }] }), Response.json({ iceServers: null })]) {
      vi.stubGlobal("fetch", providerFetch(vi.fn().mockResolvedValue(reply)));
      expect((await getTurnCredentials(env)).status).toBe(502);
    }
  });
  it("rejects invalid key IDs before sending the server key", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await getTurnCredentials({ ...env, TURN_KEY_ID: "../evil" })).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not generate credentials at or above 900 GB", async () => {
    const provider = vi.fn();
    vi.stubGlobal("fetch", providerFetch(provider, 900_000_000_000));
    const response = await getTurnCredentials(env);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "TURN_BUDGET_EXCEEDED" });
    expect(provider).not.toHaveBeenCalled();
  });
  it("fails closed if Analytics is missing, unavailable or malformed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("analytics-secret")));
    expect((await getTurnCredentials(env)).status).toBe(503);
    expect((await getTurnCredentials({ ...env, TURN_ANALYTICS_API_TOKEN: undefined })).status).toBe(503);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ errors: [{ message: "denied" }] })));
    const response = await getTurnCredentials(env);
    expect(response.status).toBe(503);
    expect(await response.text()).toBe('{"error":"TURN_BUDGET_UNAVAILABLE"}');
  });
  it("routes API paths to TURN and serves the game through static assets", async () => {
    const assets = { fetch: vi.fn().mockResolvedValue(new Response("game")) };
    for (const path of ["/api/ice-servers", "/api/ice-servers/"]) {
      expect((await worker.fetch(new Request(`https://game.example${path}`), { ASSETS: assets })).status).toBe(503);
    }
    expect(assets.fetch).not.toHaveBeenCalled();
    const response = await worker.fetch(new Request("https://game.example/play/?room=ABCDEFGH&relay=1"), { ASSETS: assets });
    expect(await response.text()).toBe("game");
    expect(assets.fetch).toHaveBeenCalledOnce();
  });
  it("rejects writes to the public credential endpoint", async () => {
    const response = await worker.fetch(new Request("https://game.example/api/ice-servers/", { method: "POST" }), { ASSETS: { fetch: vi.fn() } });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
  });
});
