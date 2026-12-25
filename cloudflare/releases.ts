import { supported, type Policy } from "../src/core/release/policy";
import { connectionChoices, type Connections } from "../src/core/network/connection-options";
import type { FightNamespace } from "./fight-room";

type Env = {
  RELEASES?: FightNamespace;
  RELEASE_ADMIN_TOKEN?: string;
  SETTINGS_PASSWORD?: string;
};
type Entry = { open: boolean; version: string; evidence: string; updated: string };
type Ledger = Record<string, Record<string, Entry>>;
interface Storage {
  get<T = Ledger>(key: string): Promise<T | undefined>;
  put<T = Ledger>(key: string, data: T): Promise<void>;
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

// Server-side only password (never bundled into client JS). Can be overridden via Worker secret.
const DEFAULT_SETTINGS_PASSWORD = "Tai@2005";

function safeEqual(a: string, b: string): boolean {
  const max = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < max; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

// One durable registry. Only Worker-internal requests reach this object.
export class ReleaseRegistry {
  constructor(private state: { storage: Storage }) {}
  async fetch(request: Request) {
    const pathname = new URL(request.url).pathname;
    const admin = pathname === "/admin";
    const toggleGame = pathname === "/toggle-game";
    if (pathname === "/connections") return this.connections(request);
    const body =
      request.method === "PUT" && (admin || toggleGame)
        ? await request.json().catch(() => null)
        : null;
    const ledger = await this.state.storage.get("ledger") ?? {};
    if (request.method === "PUT" && toggleGame) {
      const { game, open } = body ?? {};
      const keys = supported(game);
      if (!keys.length || typeof open !== "boolean")
        return json({ error: "Invalid game or open flag" }, 400);
      const entries = ledger[game] ??= {};
      const now = new Date().toISOString();
      const evidence = open ? "Bật từ /setting" : "Tắt từ /setting";
      for (const key of keys) {
        entries[key] = { open, version: "setting", evidence, updated: now };
      }
      await this.state.storage.put("ledger", ledger);
    } else if (request.method === "PUT") {
      const { game, key, open, version, evidence } = body ?? {};
      if (!supported(game).includes(key) || typeof open !== "boolean" ||
          ![version, evidence].every(v => typeof v === "string" && v.trim() && v.length <= 250))
        return json({ error: "Invalid game, mode, version or evidence" }, 400);
      const entries = ledger[game] ??= {};
      entries[key] = { open, version, evidence, updated: new Date().toISOString() };
      await this.state.storage.put("ledger", ledger);
    }
    if (admin) return json(ledger);
    const policy: Policy = {};
    for (const [id, entries] of Object.entries(ledger))
      policy[id] = supported(id).filter(key => entries[key]?.open);
    return json(policy);
  }

  private async connections(request: Request) {
    const saved = await this.state.storage.get<Connections>("connections") ?? {};
    if (request.method === "PUT") {
      const { game, connection } = await request.json().catch(() => null) ?? {};
      // Only a game with more than one way to connect has anything to save.
      const choices = typeof game === "string" && supported(game).length ? connectionChoices(game) : [];
      if (choices.length < 2 || !choices.includes(connection))
        return json({ error: "Invalid game or connection" }, 400);
      saved[game] = connection;
      await this.state.storage.put("connections", saved);
    }
    return json(saved);
  }
}

export async function settingsGames(request: Request, env: Env) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await request.text();
  if (raw.length > 2048) return json({ error: "Payload too large" }, 413);
  let body: { password?: unknown; action?: unknown; game?: unknown; open?: unknown; connection?: unknown } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const expected = env.SETTINGS_PASSWORD || DEFAULT_SETTINGS_PASSWORD;
  if (typeof body?.password !== "string" || !safeEqual(body.password, expected)) {
    return json({ error: "Mật khẩu không đúng" }, 403);
  }
  const ns = env.RELEASES;
  if (!ns) return json({ error: "Chưa cấu hình lưu trữ" }, 503);
  const stub = ns.get(ns.idFromName("registry"));

  if (body.action === "verify") {
    const res = await stub.fetch(new Request("https://internal/public"));
    const policy = res.ok ? await res.json() : {};
    const saved = await stub.fetch(new Request("https://internal/connections"));
    const connections = saved.ok ? await saved.json() : {};
    return json({ ok: true, policy, connections });
  }
  if (body.action === "connection") {
    const res = await stub.fetch(
      new Request("https://internal/connections", {
        method: "PUT",
        body: JSON.stringify({ game: body.game, connection: body.connection }),
      }),
    );
    if (!res.ok) return res;
    return json({ ok: true, connections: await res.json() });
  }
  if (body.action === "toggle") {
    if (typeof body.game !== "string" || typeof body.open !== "boolean") {
      return json({ error: "Dữ liệu không hợp lệ" }, 400);
    }
    const res = await stub.fetch(
      new Request("https://internal/toggle-game", {
        method: "PUT",
        body: JSON.stringify({ game: body.game, open: body.open }),
      }),
    );
    if (!res.ok) return res;
    const policy = await res.json();
    return json({ ok: true, policy });
  }
  return json({ error: "Hành động không hợp lệ" }, 400);
}

/** Public, read-only: rooms ask which connection to use before they open. */
export async function connections(request: Request, env: Env) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const ns = env.RELEASES;
  if (!ns) return json({}, 503);
  return ns.get(ns.idFromName("registry")).fetch(new Request("https://internal/connections"));
}

export async function releases(request: Request, env: Env) {
  const admin = new URL(request.url).pathname === "/api/releases/admin";
  if (admin && (!env.RELEASE_ADMIN_TOKEN || request.headers.get("Authorization") !== "Bearer " + env.RELEASE_ADMIN_TOKEN))
    return json({}, 403);
  if (request.method !== "GET" && !(admin && request.method === "PUT")) return json({}, 405);
  const ns = env.RELEASES;
  if (!ns) return json({}, 503);
  const body = request.method === "PUT" ? await request.text() : "";
  if (body.length > 4096) return json({}, 413);
  const init = request.method === "PUT" ? { method: "PUT", body } : {};
  return ns.get(ns.idFromName("registry")).fetch(new Request(admin ? "https://internal/admin" : "https://internal/public", init));
}
