import { afterEach, describe, expect, it, vi } from "vitest";
import { loadRtcConfiguration, parseIceServers } from "./ice-config";

const servers = [
  { urls: "stun:stun.example.com:3478" },
  { urls: ["turn:relay.example.com:80?transport=tcp", "turns:relay.example.com:443?transport=tcp"], username: "temporary-user", credential: "temporary-password" },
];
afterEach(() => vi.unstubAllGlobals());

describe("TURN configuration", () => {
  it("requires authenticated TURN, not just STUN", () => {
    expect(parseIceServers(servers)).toHaveLength(2);
    expect(parseIceServers([servers[0]])).toBeNull();
    expect(parseIceServers([{ urls: "turn:relay.example.com:80" }])).toBeNull();
    expect(parseIceServers([{ urls: "https://example.com", username: "u", credential: "p" }])).toBeNull();
    expect(parseIceServers(null)).toBeNull();
  });

  it("fetches runtime credentials and permits TURN fallback normally", async () => {
    vi.stubGlobal("window", { location: { search: "" } });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ iceServers: servers }));
    vi.stubGlobal("fetch", fetchMock);
    const config = await loadRtcConfiguration();
    expect(config.iceTransportPolicy).toBe("all");
    expect(config.iceServers?.[1].username).toBe("temporary-user");
    expect(fetchMock).toHaveBeenCalledWith("/api/ice-servers/", expect.objectContaining({ cache: "no-store", signal: expect.any(AbortSignal) }));
  });

  it("forces relay for testing without a direct-connection false positive", async () => {
    vi.stubGlobal("window", { location: { search: "?game=tank-maze&relay=1" } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ iceServers: servers })));
    expect((await loadRtcConfiguration()).iceTransportPolicy).toBe("relay");
  });

  it("surfaces missing config or provider errors instead of silently using STUN", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadRtcConfiguration()).rejects.toThrow("chưa sẵn sàng");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ iceServers: [servers[0]] })));
    await expect(loadRtcConfiguration()).rejects.toThrow("không hợp lệ");
  });

  it("explains budget cutoffs and monitoring outages without suggesting a bypass", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "TURN_BUDGET_EXCEEDED" }, { status: 503 })));
    await expect(loadRtcConfiguration()).rejects.toThrow("giới hạn dung lượng");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "TURN_BUDGET_UNAVAILABLE" }, { status: 503 })));
    await expect(loadRtcConfiguration()).rejects.toThrow("chưa kiểm tra được hạn mức");
  });
  it.each(["localhost", "127.0.0.1", "[::1]"])("supports a static preview at %s only when the route is absent", async (hostname) => {
    vi.stubGlobal("window", { location: { hostname, search: "" } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(loadRtcConfiguration()).resolves.toMatchObject({
      directOnly: true, iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
    });
    window.location.search = "?relay=1";
    await expect(loadRtcConfiguration()).rejects.toThrow("relay");
    window.location.search = "";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "TURN_BUDGET_EXCEEDED" }, { status: 503 })));
    await expect(loadRtcConfiguration()).rejects.toThrow("giới hạn dung lượng");
  });

  it("keeps TURN mandatory on public sites even on 404", async () => {
    vi.stubGlobal("window", { location: { hostname: "game.example", search: "" } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(loadRtcConfiguration()).rejects.toThrow("chưa sẵn sàng");
  });

  it("passes cancellation into the credential request", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi.fn((_url, init) => {
      expect(init.signal.aborted).toBe(true);
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadRtcConfiguration(controller.signal)).rejects.toThrow("Aborted");
  });
});
