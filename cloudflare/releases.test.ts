import { expect, it } from "vitest";
import { accounts } from "./accounts";
import { accountsEnv } from "./accounts-test-env";
import { connections, ReleaseRegistry, settingsGames } from "./releases";
import type { FightNamespace } from "./fight-room";
import worker, { type WorkerEnv } from "./worker";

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
  return { ...accountsEnv({ ADMINNAME: "chu_kho", PASSWORDADMIN: "mat-khau-dai" }), RELEASES: ns };
}

async function signUp(env: ReturnType<typeof makeEnv>, username: string) {
  const response = await accounts(new Request("https://site/api/account/register", {
    method: "POST",
    headers: { Origin: "https://site" },
    body: JSON.stringify({ username, password: "mat-khau-dai", name: username }),
  }), env);
  expect(response.status).toBe(200);
  return response.headers.get("Set-Cookie")!.split(";")[0];
}

async function signInAdmin(env: ReturnType<typeof makeEnv>) {
  const response = await accounts(new Request("https://site/api/account/login", {
    method: "POST",
    headers: { Origin: "https://site" },
    body: JSON.stringify({ username: "chu_kho", password: "mat-khau-dai" }),
  }), env);
  expect(response.status).toBe(200);
  return response.headers.get("Set-Cookie")!.split(";")[0];
}

const settingsRequest = (body: unknown, cookie = "", origin = "https://site") =>
  new Request("https://site/api/account/settings/games", {
    method: "POST",
    headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });

it("lets only a signed-in admin read or change settings", async () => {
  const env = makeEnv();
  const player = await signUp(env, "nguoi_choi");
  const admin = await signInAdmin(env);
  const toggle = { action: "toggle", game: "mist-herd", open: true };
  const status = async (cookie?: string, origin?: string) =>
    (await settingsGames(settingsRequest(toggle, cookie, origin), env)).status;

  expect(await status()).toBe(401);
  expect(await status("kgt_session=chu_kho." + "0".repeat(64))).toBe(401);
  expect(await status(player)).toBe(403);
  expect(await status(admin, "https://evil.example")).toBe(403);
  const policy = await settingsGames(settingsRequest({ action: "load" }, admin), env);
  expect(await policy.json()).toEqual({ ok: true, policy: {}, connections: {} });
});

it("is reachable through the Worker under the session cookie's path", async () => {
  const env = makeEnv();
  const admin = await signInAdmin(env);
  const response = await worker.fetch(settingsRequest({ action: "load" }, admin), env as unknown as WorkerEnv);
  expect(response.status).toBe(200);
});

it("toggles games for an admin", async () => {
  const env = makeEnv();
  const admin = await signInAdmin(env);

  const opened = await settingsGames(
    settingsRequest({ action: "toggle", game: "mist-herd", open: true }, admin),
    env,
  );
  expect(opened.status).toBe(200);
  const openBody = (await opened.json()) as { ok: boolean; policy: Record<string, string[]> };
  expect(openBody.policy["mist-herd"].length).toBeGreaterThan(0);

  const closed = await settingsGames(
    settingsRequest({ action: "toggle", game: "mist-herd", open: false }, admin),
    env,
  );
  expect(closed.status).toBe(200);
  const closedBody = (await closed.json()) as { ok: boolean; policy: Record<string, string[]> };
  expect(closedBody.policy["mist-herd"]).toEqual([]);
});

it("saves a connection only for a game that really has it", async () => {
  const env = makeEnv();
  const admin = await signInAdmin(env);
  const save = (game: string, connection: string, cookie = admin) =>
    settingsGames(settingsRequest({ action: "connection", game, connection }, cookie), env);
  const read = async () => (await connections(new Request("https://site/api/connections"), env)).json();

  expect((await save("mist-herd", "cloud", "")).status).toBe(401);
  expect((await save("lat-dat", "cloud")).status).toBe(400);
  expect((await save("mist-herd", "lan")).status).toBe(400);
  expect((await save("__proto__", "cloud")).status).toBe(400);
  expect(await read()).toEqual({});

  expect((await save("mist-herd", "cloud")).status).toBe(200);
  expect((await save("caro", "p2p")).status).toBe(200);
  expect(await read()).toEqual({ "mist-herd": "cloud", caro: "p2p" });

  const write = await connections(new Request("https://site/api/connections", { method: "PUT" }), env);
  expect(write.status).toBe(405);
});
