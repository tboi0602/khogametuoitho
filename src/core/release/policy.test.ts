import { describe, it, expect, vi } from "vitest";
import worker from "../../../cloudflare/worker";
import { ReleaseRegistry } from "../../../cloudflare/releases";
import { games } from "../../games/catalog";
import { available, canPlay, canSeat, localKey, supported, testPolicy } from "./policy";

describe("mode gates", () => {
  it("requires explicit evidence for each supported configuration", () => {
    for (const game of games) {
      expect(available({}, game.id).keys).toEqual([]);
      expect(available(testPolicy,game.id).max).toBe(game.maxPlayers);
      for (const n of game.localPlayers) expect(supported(game.id)).toContain(localKey(n));
    }
    expect(canPlay({"tien-len":["local-2"]},"tien-len","local-2")).toBe(false);
    expect(canPlay({"block-duel":["local-1"]},"block-duel",localKey(1,{mode:"sprint"}))).toBe(false);
    expect(canPlay({"tank-maze":["local-2"]},"tank-maze","local-3")).toBe(false);
  });
  it("allows a waiting room to fill without authorizing smaller or larger matches", () => {
    const rules = {"tank-maze":["online-3"]};
    expect(canSeat(rules,"tank-maze",2,false)).toBe(true);
    expect(canSeat(rules,"tank-maze",3,false)).toBe(false);
    expect(canSeat(rules,"tank-maze",2,true)).toBe(false);
    expect(canSeat({},"tank-maze",3,true)).toBe(false);
    expect(canPlay(rules,"tank-maze","online-2")).toBe(false);
    expect(canPlay(rules,"tank-maze","online-3")).toBe(true);
    expect(canPlay(rules,"tank-maze","online-4")).toBe(false);
  });
});

function harness() {
  const db = new Map();
  const registry = new ReleaseRegistry({ storage: {
    get: async key => db.get(key), put: async (key,value) => { db.set(key, structuredClone(value)); }
  }});
  const fight = vi.fn(async () => new Response("paired"));
  const env = {
    RELEASE_ADMIN_TOKEN: "local-test", ASSETS: { fetch: vi.fn() },
    RELEASES: { idFromName: String, get: () => registry },
    FIGHT_ROOMS: { idFromName: String, get: () => ({ fetch: fight }) }
  };
  const request = (path:string, init?: RequestInit) => worker.fetch(new Request("https://game.example/api/" + path,init),env);
  const change = (key:string, open:boolean, token="local-test", evidence="private note") =>
    request("releases/admin",{method:"PUT",headers:{Authorization:"Bearer "+token},body:JSON.stringify({
      game:"bleach-vs-naruto", key, open, version:"test", evidence
    })});
  return { request, change, fight, env };
}

describe("Worker release registry", () => {
  it("denies unauthorized writes, unknown modes and missing evidence",async () => {
    const {request,change,env}=harness();
    expect((await request("releases/admin")).status).toBe(403);
    expect((await change("online-2",true,"wrong")).status).toBe(403);
    expect((await change("online-3",true)).status).toBe(400);
    expect((await change("online-2",true,"local-test","")).status).toBe(400);
    expect((await request("releases",{method:"PUT"})).status).toBe(405);
    env.RELEASE_ADMIN_TOKEN="";
    expect((await change("online-2",true)).status).toBe(403);
    expect(await (await request("releases")).json()).toEqual({});
  });
  it("blocks new fights when locked, leaves local open and never publishes evidence", async () => {
    const {request,change,fight}=harness();
    const join = () => request("fight/"+"a".repeat(64)+"/0",{headers:{Origin:"https://game.example",Upgrade:"websocket"}});
    expect((await join()).status).toBe(403);
    expect((await change("local-2",true)).status).toBe(200);
    expect((await change("online-2",true)).status).toBe(200);
    expect((await join()).status).toBe(200);
    expect((await change("online-2",false)).status).toBe(200);
    expect((await join()).status).toBe(403);
    expect(fight).toHaveBeenCalledTimes(1);
    const result=await request("releases");
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(await result.json()).toEqual({"bleach-vs-naruto":["local-2"]});
  });
});
