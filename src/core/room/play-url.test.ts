import { describe, it, expect } from "vitest";
import { playUrl, readPlayIntent } from "./play-url";

describe("play step URLs", () => {
  it("gives setup modes and a match different URLs", () => {
    const urls = [playUrl("tank-maze", "choose"), playUrl("tank-maze", "local"), playUrl("tank-maze", "create"), playUrl("tank-maze", "join"), playUrl("tank-maze", "local", "game")];
    expect(new Set(urls).size).toBe(urls.length);
    for (const mode of ["choose", "local", "create", "join"] as const) {
      expect(readPlayIntent(new URL(playUrl("tank-maze", mode), "http://localhost").searchParams)).toBe(mode);
    }
  });
  it("routes old local links to online setup when a game no longer supports local play", () => {
    expect(readPlayIntent(new URLSearchParams("game=lat-dat&mode=local"), false)).toBe("choose");
    expect(readPlayIntent(new URLSearchParams("game=lat-dat&mode=local&room=4321"), false)).toBe("join");
  });
  it("preserves host mode in a room and supports old invitation links", () => {
    const url = new URL(playUrl("tank-maze", "create", "lobby", "ABCD2345"), "http://localhost");
    expect(readPlayIntent(url.searchParams)).toBe("create");
    expect(url.searchParams.get("room")).toBe("ABCD2345");
    expect(readPlayIntent(new URLSearchParams("room=ABCD2345"))).toBe("join");
    expect(playUrl("tank-maze", "choose", "setup", "ABCD2345")).not.toContain("room=");
  });
});
