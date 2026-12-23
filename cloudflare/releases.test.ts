import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ReleaseRegistry, settingsGames } from "./releases";
import type { FightNamespace } from "./fight-room";

function makeEnv() {
  const store = new Map<string, unknown>();
  const registry = new ReleaseRegistry({
    storage: {
      async get(key) {
        return store.get(key) as never;
      },
      async put(key, data) {
        store.set(key, data);
      },
    },
  });
  const ns: FightNamespace = {
    idFromName: () => "registry",
    get: () => ({ fetch: (req) => registry.fetch(req) }),
  };
  return { RELEASES: ns };
}

it("rejects wrong passwords and toggles games only with valid server password", async () => {
  const env = makeEnv();

  const bad = await settingsGames(
    new Request("https://site/api/settings/games", {
      method: "POST",
      body: JSON.stringify({ action: "verify", password: "wrong" }),
    }),
    env,
  );
  expect(bad.status).toBe(403);

  const ok = await settingsGames(
    new Request("https://site/api/settings/games", {
      method: "POST",
      body: JSON.stringify({ action: "verify", password: "Tai@2005" }),
    }),
    env,
  );
  expect(ok.status).toBe(200);
  expect(await ok.json()).toEqual({ ok: true, policy: {} });

  const opened = await settingsGames(
    new Request("https://site/api/settings/games", {
      method: "POST",
      body: JSON.stringify({
        action: "toggle",
        password: "Tai@2005",
        game: "mist-herd",
        open: true,
      }),
    }),
    env,
  );
  expect(opened.status).toBe(200);
  const openBody = (await opened.json()) as { ok: boolean; policy: Record<string, string[]> };
  expect(openBody.policy["mist-herd"].length).toBeGreaterThan(0);

  const closed = await settingsGames(
    new Request("https://site/api/settings/games", {
      method: "POST",
      body: JSON.stringify({
        action: "toggle",
        password: "Tai@2005",
        game: "mist-herd",
        open: false,
      }),
    }),
    env,
  );
  expect(closed.status).toBe(200);
  const closedBody = (await closed.json()) as { ok: boolean; policy: Record<string, string[]> };
  expect(closedBody.policy["mist-herd"]).toEqual([]);
});

it("never embeds the admin password in client /setting source files", () => {
  const page = readFileSync("src/app/setting/page.tsx", "utf8");
  const client = readFileSync("src/app/setting/SettingClient.tsx", "utf8");
  expect(page + client).not.toContain("Tai@2005");
});
