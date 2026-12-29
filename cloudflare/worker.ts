import { reports, type ReportsEnv } from "./reports";
export { ReportInbox } from "./reports";
import { accounts, type AccountsEnv } from "./accounts";
export { UserAccount } from "./accounts";
import { connections, releases, settingsGames } from "./releases";
export { ReleaseRegistry } from "./releases";
import { available, canPlay } from "../src/core/release/policy";
import { getTurnCredentials, type TurnEnv } from "../src/server/turn-credentials";

import { upgradeFight, type FightNamespace } from "./fight-room";
export { FightRoom } from "./fight-room";
import { upgradePair } from "./pair-room";
import { DUB_GAME, dubFiles, sweepDubFiles, type DubAi, type DubBucket } from "./dub-storage";
import { dubClips, sweepClips } from "./dub-clips";
import { settingsResources } from "./dub-admin";
export { PairRoom } from "./pair-room";

export type WorkerEnv = TurnEnv & ReportsEnv & AccountsEnv & { RELEASES?: FightNamespace; RELEASE_ADMIN_TOKEN?: string; FIGHT_ROOMS?: FightNamespace; PAIRS?: FightNamespace; DUB_FILES?: DubBucket; AI?: DubAi; DUB_DEV_OPEN?: string; ASSETS: { fetch(request: Request): Promise<Response> } };

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const path = new URL(request.url).pathname;
    // Under /api/account/ because the session cookie is only sent there.
    if (path === "/api/account/settings/games") return settingsGames(request, env);
    if (path === "/api/account/settings/resources") return settingsResources(request, env);
    if (path === "/api/account/dub/clips" || path.startsWith("/api/account/dub/clips/")) {
      const whoami = async (incoming: Request) => {
        const cookie = incoming.headers.get("Cookie");
        if (!cookie) return null;
        const me = await accounts(new Request(new URL("/api/account/me", incoming.url), { headers: { Cookie: cookie } }), env);
        if (!me.ok) return null;
        const body = await me.json().catch(() => null) as { profile?: { username?: string } } | null;
        return body?.profile?.username ?? null;
      };
      const released = async () => {
        const response = await releases(new Request("https://internal/api/releases"), env);
        return response.ok && available(await response.json(), DUB_GAME).online.length > 0;
      };
      return dubClips(request, { DUB_FILES: env.DUB_FILES, whoami, released });
    }
    if (path.startsWith("/api/account/")) return accounts(request, env);
    if (path === "/api/reports" || path === "/api/reports/admin") return reports(request, env);
    if (path === "/api/releases" || path === "/api/releases/admin") return releases(request, env);
    if (path === "/api/connections") return connections(request, env);
    if (path.startsWith("/api/dub/")) {
      // `DUB_DEV_OPEN=1` in .dev.vars opens the game on a local `wrangler dev` without /setting.
      const policy = async () => {
        if (env.DUB_DEV_OPEN === "1") return { [DUB_GAME]: ["online-2"] };
        const response = await releases(new Request("https://internal/api/releases"), env);
        return response.ok ? response.json() : {};
      };
      return dubFiles(request, { DUB_FILES: env.DUB_FILES, AI: env.AI, policy });
    }
    if (path.startsWith("/api/pair/") && env.PAIRS) return upgradePair(request, env.PAIRS, true);
    if (path.startsWith("/api/fight/")) {
      if (new URL(request.url).searchParams.get("resume")==="1") return upgradeFight(request, env.FIGHT_ROOMS);
      const policy = await releases(new Request("https://internal/api/releases"), env);
      if (!policy.ok || !canPlay(await policy.json(), "bleach-vs-naruto", "online-2"))
        return Response.json({ error: "MODE_LOCKED" }, { status: 403 });
      return upgradeFight(request, env.FIGHT_ROOMS);
    }
    if (path === "/api/ice-servers" || path === "/api/ice-servers/") {
      if (request.method !== "GET") {
        return new Response(null, { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } });
      }
      return getTurnCredentials(env);
    }
    return env.ASSETS.fetch(request);
  },
  // Hourly (see `triggers` in wrangler.jsonc): Lồng Tiếng room files are kept for 24 hours,
  // prepared clips for 30 days after their last use.
  async scheduled(_controller: unknown, env: WorkerEnv): Promise<void> {
    await sweepDubFiles(env.DUB_FILES);
    await sweepClips(env.DUB_FILES);
  },
};

export default worker;
