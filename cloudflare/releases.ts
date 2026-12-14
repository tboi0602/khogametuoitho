import { supported, type Policy } from "../src/core/release/policy";
import type { FightNamespace } from "./fight-room";

type Env = { RELEASES?: FightNamespace; RELEASE_ADMIN_TOKEN?: string };
type Entry = { open: boolean; version: string; evidence: string; updated: string };
type Ledger = Record<string, Record<string, Entry>>;
interface Storage {
  get(key: string): Promise<Ledger | undefined>;
  put(key: string, data: Ledger): Promise<void>;
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

// One durable registry. Only Worker-internal requests reach this object.
export class ReleaseRegistry {
  constructor(private state: { storage: Storage }) {}
  async fetch(request: Request) {
    const admin = new URL(request.url).pathname === "/admin";
    const body = request.method === "PUT" && admin ? await request.json().catch(() => null) : null;
    const ledger = await this.state.storage.get("ledger") ?? {};
    if (request.method === "PUT") {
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
