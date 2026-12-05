import { parseIceServers } from "../core/network/ice-config";

export type TurnEnv = { TURN_KEY_ID?: string; TURN_KEY_API_TOKEN?: string };

export async function getTurnCredentials(env: TurnEnv): Promise<Response> {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!env.TURN_KEY_ID || !/^[a-zA-Z0-9_-]+$/.test(env.TURN_KEY_ID) || !env.TURN_KEY_API_TOKEN) {
    return Response.json({ error: "TURN_NOT_CONFIGURED" }, { status: 503, headers });
  }
  try {
    const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 86400 }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
      // Workers before 2026-12-22 do not enable redirect:"error" by default.
      // Manual keeps the bearer token on the fixed origin; redirects fail !ok below.
      redirect: "manual",
    });
    if (!response.ok) throw new Error("TURN_UPSTREAM_ERROR");
    const body: unknown = await response.json();
    const iceServers = parseIceServers((body as { iceServers?: unknown })?.iceServers);
    if (!iceServers) throw new Error("TURN_INVALID_RESPONSE");
    return Response.json({ iceServers }, { headers });
  } catch {
    return Response.json({ error: "TURN_UNAVAILABLE" }, { status: 502, headers });
  }
}
