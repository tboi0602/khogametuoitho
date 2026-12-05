import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/api/ice-servers/route";

beforeEach(() => {
  vi.stubEnv("METERED_APP_NAME", "test-game");
  vi.stubEnv("METERED_TURN_API_KEY", "management-secret");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("TURN credentials endpoint", () => {
  it("fails clearly when setup is missing without contacting a provider", async () => {
    vi.stubEnv("METERED_TURN_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns only WebRTC credentials and never the management key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([
      { urls: "turns:relay.example.com:443", username: "u", credential: "p", apiKey: "management-secret" },
    ]));
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.text();
    expect(body).toContain("turns:relay.example.com:443");
    expect(body).not.toContain("management-secret");
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://test-game.metered.live/api/v1/turn/credentials?apiKey=management-secret");
  });

  it("does not leak upstream errors containing credentials", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("https://test-game.metered.live?apiKey=management-secret")));
    const response = await GET();
    expect(response.status).toBe(502);
    expect(await response.text()).toBe('{"error":"TURN_UNAVAILABLE"}');
  });

  it("rejects a STUN-only provider response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([{ urls: "stun:stun.example.com" }])));
    expect((await GET()).status).toBe(502);
  });

  it("rejects app names that could redirect the credential request", async () => {
    vi.stubEnv("METERED_APP_NAME", "evil.com/path");
    vi.stubGlobal("fetch", vi.fn());
    expect((await GET()).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
});
