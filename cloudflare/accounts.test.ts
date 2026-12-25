import { expect, it } from "vitest";
import { accounts, type AccountsEnv } from "./accounts";
import { accountsEnv as setup } from "./accounts-test-env";

type Call = { method?: string; cookie?: string; json?: unknown; body?: Uint8Array; origin?: string; account?: string };
const call = (env: AccountsEnv, path: string, { method = "GET", cookie, json, body, origin = "https://site", account }: Call = {}) =>
  accounts(new Request("https://site/api/account/" + path, {
    method,
    headers: {
      ...(method === "GET" ? {} : { Origin: origin }),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(account ? { "X-Account": account } : {}),
    },
    body: json === undefined ? (body as BodyInit | undefined) : JSON.stringify(json),
  }), env);

const cookieOf = (response: Response) => response.headers.get("Set-Cookie")!.split(";")[0];

async function register(env: AccountsEnv, username = "minh_01") {
  const response = await call(env, "register", {
    method: "POST", json: { username, password: "mat-khau-dai", name: "Minh", nickname: "Mít" },
  });
  const data = (await response.json()) as { recoveryCode: string; profile: { nickname: string; username: string } };
  return { response, data, cookie: cookieOf(response) };
}

it("registers once per username with a private session cookie", async () => {
  const env = setup();
  const { response, data, cookie } = await register(env, "Minh_01");
  expect(response.status).toBe(200);
  expect(data.profile).toMatchObject({ username: "minh_01", nickname: "Mít" });
  expect(data.recoveryCode).toMatch(/^([2-9A-HJ-NP-Z]{4}-){3}[2-9A-HJ-NP-Z]{4}$/);
  expect(response.headers.get("Set-Cookie")).toContain("HttpOnly; SameSite=Lax");
  expect(response.headers.get("Set-Cookie")).toContain("Secure");
  expect(response.headers.has("X-Session")).toBe(false);
  expect((await call(env, "me", { cookie })).status).toBe(200);
  const again = await call(env, "register", { method: "POST", json: { username: "minh_01", password: "khac-hoan-toan", name: "X" } });
  expect(again.status).toBe(409);
});

it("signs in and out, and rejects wrong passwords and other sites", async () => {
  const env = setup();
  await register(env);
  const login = (password: string, origin?: string) =>
    call(env, "login", { method: "POST", origin, json: { username: "minh_01", password } });
  expect((await login("sai-mat-khau")).status).toBe(401);
  expect((await login("mat-khau-dai", "https://evil.example")).status).toBe(403);
  const cookie = cookieOf(await login("mat-khau-dai"));
  expect((await call(env, "logout", { method: "POST", cookie, json: {} })).headers.get("Set-Cookie")).toContain("Max-Age=0");
  expect((await call(env, "me", { cookie })).status).toBe(401);
  expect((await call(env, "me", { cookie: "kgt_session=minh_01." + "0".repeat(64) })).status).toBe(401);
});

it("locks password guessing for one address", async () => {
  const env = setup();
  await register(env);
  const login = (password: string) => call(env, "login", { method: "POST", json: { username: "minh_01", password } });
  for (let i = 0; i < 8; i++) expect((await login("doan-mo-" + i)).status).toBe(401);
  expect((await login("mat-khau-dai")).status).toBe(429);
});

it("resets a password with the recovery code exactly once and ends old sessions", async () => {
  const env = setup();
  const { data, cookie } = await register(env);
  const recover = (recoveryCode: string) =>
    call(env, "recover", { method: "POST", json: { username: "minh_01", recoveryCode, password: "mat-khau-moi" } });
  const done = await recover(data.recoveryCode.toLowerCase());
  expect(done.status).toBe(200);
  expect(((await done.json()) as { recoveryCode: string }).recoveryCode).not.toBe(data.recoveryCode);
  expect((await recover(data.recoveryCode)).status).toBe(401);
  expect((await call(env, "me", { cookie })).status).toBe(401);
  expect((await call(env, "login", { method: "POST", json: { username: "minh_01", password: "mat-khau-moi" } })).status).toBe(200);
});

it("keeps profile, saved data, drawings and avatar for their owner only", async () => {
  const env = setup();
  const { cookie } = await register(env);
  const other = (await register(env, "lan")).cookie;

  await call(env, "profile", { method: "PUT", cookie, json: { name: "Minh Anh", nickname: "" } });
  expect(await (await call(env, "me", { cookie })).json()).toMatchObject({ profile: { name: "Minh Anh", nickname: "" } });

  const put = (json: unknown) => call(env, "data", { method: "PUT", cookie, json });
  expect((await put({ set: { "lat-dat:look": "{}", "bvn-audio-v1": "{}" } })).status).toBe(200);
  expect((await put({ remove: ["bvn-audio-v1"] })).status).toBe(200);
  expect((await put({ set: { "anything-else": "x" } })).status).toBe(400);
  expect(await (await call(env, "data", { cookie })).json()).toEqual({ entries: { "lat-dat:look": "{}" } });
  expect(await (await call(env, "data", { cookie: other })).json()).toEqual({ entries: {} });
  expect((await call(env, "data", { cookie, account: "lan" })).status).toBe(409);

  const drawing = { id: "match_1:0", ops: [] };
  await call(env, "drawings/match_1%3A0", { method: "PUT", cookie, json: drawing });
  expect(await (await call(env, "drawings/match_1%3A0", { cookie })).json()).toEqual(drawing);
  expect((await call(env, "drawings/match_1%3A0", { cookie: other })).status).toBe(404);
  expect(await (await call(env, "drawings", { cookie })).json()).toMatchObject({ drawings: [{ id: "match_1:0" }] });

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  expect((await call(env, "avatar", { method: "PUT", cookie, body: new TextEncoder().encode("<svg/>") })).status).toBe(400);
  expect((await call(env, "avatar", { method: "PUT", cookie, body: new Uint8Array(300_001) })).status).toBe(413);
  expect((await call(env, "avatar", { method: "PUT", cookie, body: png })).status).toBe(200);
  const served = await call(env, "avatar", { cookie });
  expect(served.headers.get("Content-Type")).toBe("image/png");
  expect(served.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(new Uint8Array(await served.arrayBuffer())).toEqual(png);
  const del = { method: "DELETE", cookie };
  expect((await call(env, "avatar", del)).status).toBe(405);
  expect((await call(env, "drawings", { ...del, origin: "https://other" })).status).toBe(403);
  expect((await call(env, "drawings", { ...del, account: "lan" })).status).toBe(409);
  expect((await call(env, "drawings", del)).status).toBe(200);
  expect(await (await call(env, "drawings", { cookie })).json()).toEqual({ drawings: [], used: png.length });
  expect((await call(env, "avatar", { cookie })).status).toBe(200);
});

it("takes only exact action names, so an encoded one cannot skip the address limit or a check", async () => {
  const env = setup();
  await register(env);
  const forged = "kgt_session=minh_01." + "0".repeat(64);
  const send = (path: string, method = "POST") =>
    call(env, path, { method, cookie: forged, json: { username: "minh_01", password: "mat-khau-dai", name: "X" } });
  for (const path of ["%6Cogin", "r%65gister", "%72ecover", "limit"]) expect((await send(path)).status).toBe(404);
  for (const path of ["%61vatar", "drawings%2Fm1", "drawings/a%2Fb", "drawings/%E0%A4"])
    expect((await send(path, "PUT")).status).toBe(404);
});

const ADMIN = { ADMINNAME: "Chu_Kho", PASSWORDADMIN: "gia-tri-chi-de-test" };
const signIn = (env: AccountsEnv, username: string, password: string) =>
  call(env, "login", { method: "POST", json: { username, password } });
const profileOf = async (response: Response) => ((await response.json()) as { profile: { admin: boolean } }).profile;

it("signs the admin in from the secrets, without signing up first", async () => {
  const env = setup(ADMIN);
  expect((await signIn(env, "chu_kho", "sai-mat-khau")).status).toBe(401);
  const response = await signIn(env, "chu_kho", ADMIN.PASSWORDADMIN);
  expect(response.status).toBe(200);
  const cookie = cookieOf(response);
  expect(await profileOf(await call(env, "me", { cookie }))).toMatchObject({ username: "chu_kho", admin: true });
  const player = await register(env, "nguoi_choi");
  const edited = await call(env, "profile", { method: "PUT", cookie: player.cookie, json: { name: "X", admin: true } });
  expect(await profileOf(edited)).toMatchObject({ admin: false });
});

it("keeps the admin name from being registered, recovered or guessed", async () => {
  const env = setup(ADMIN);
  const taken = await call(env, "register", { method: "POST", json: { username: "chu_kho", password: "mat-khau-dai", name: "X" } });
  expect(taken.status).toBe(409);
  for (let i = 0; i < 8; i++) expect((await signIn(env, "chu_kho", "doan-mo-" + i)).status).toBe(401);
  expect((await signIn(env, "chu_kho", ADMIN.PASSWORDADMIN)).status).toBe(429);
});

it("gives nothing to someone who held the name before it became the admin's", async () => {
  const vars: typeof ADMIN | Record<string, string> = {};
  const env = setup(vars);
  const early = await register(env, "chu_kho");
  Object.assign(env, ADMIN);
  expect((await call(env, "me", { cookie: early.cookie })).status).toBe(401);
  expect((await signIn(env, "chu_kho", "mat-khau-dai")).status).toBe(401);
  const recovered = await call(env, "recover", {
    method: "POST", json: { username: "chu_kho", password: "mat-khau-moi", recoveryCode: early.data.recoveryCode },
  });
  expect(recovered.status).toBe(401);
});

it("signs the admin out when the password secret changes or goes", async () => {
  const env = setup(ADMIN);
  const cookie = cookieOf(await signIn(env, "chu_kho", ADMIN.PASSWORDADMIN));
  env.PASSWORDADMIN = "gia-tri-da-doi";
  expect((await call(env, "me", { cookie })).status).toBe(401);
  delete env.PASSWORDADMIN;
  expect((await call(env, "me", { cookie })).status).toBe(401);
  expect((await signIn(env, "chu_kho", "")).status).toBe(401);
});

it("takes any admin name and password, and keeps the rules for everyone else", async () => {
  for (const [name, password] of [["Chủ Kho ✨.x", "1"], ["a", "mật khẩu rất dài ".repeat(12)], ["  Sếp;=%  ", " x "]]) {
    const env = setup({ ADMINNAME: name, PASSWORDADMIN: password });
    expect((await signIn(env, name, password + "sai")).status).toBe(401);
    const response = await signIn(env, name.normalize("NFD"), password);
    expect(response.status).toBe(200);
    const cookie = cookieOf(response);
    const username = name.trim().toLowerCase();
    const me = await call(env, "me", { cookie, account: encodeURIComponent(username) });
    expect(await profileOf(me)).toMatchObject({ username, admin: true });
  }
  const env = setup(ADMIN);
  expect((await signIn(env, "không hợp lệ", "gi-do")).status).toBe(401);
  expect((await signIn(env, "", "")).status).toBe(401);
  const register = await call(env, "register", { method: "POST", json: { username: "a", password: "mat-khau-dai", name: "X" } });
  expect(register.status).toBe(400);
});

it("has no admin when the name is empty", async () => {
  const env = setup({ ADMINNAME: "  ", PASSWORDADMIN: "1" });
  expect((await signIn(env, "  ", "1")).status).toBe(401);
});
