import { getTurnCredentials, type TurnEnv } from "../src/server/turn-credentials";

export type WorkerEnv = TurnEnv & { ASSETS: { fetch(request: Request): Promise<Response> } };

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === "/api/ice-servers" || path === "/api/ice-servers/") {
      if (request.method !== "GET") {
        return new Response(null, { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } });
      }
      return getTurnCredentials(env);
    }
    return env.ASSETS.fetch(request);
  },
};

export default worker;
