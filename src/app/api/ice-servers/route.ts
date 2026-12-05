import { parseIceServers } from "../../../core/network/ice-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const app = process.env.METERED_APP_NAME;
  const key = process.env.METERED_TURN_API_KEY;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!app || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(app) || !key) {
    return Response.json({ error: "TURN_NOT_CONFIGURED" }, { status: 503, headers });
  }
  try {
    const url = new URL(`https://${app}.metered.live/api/v1/turn/credentials`);
    url.searchParams.set("apiKey", key);
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5_000), redirect: "error" });
    if (!response.ok) throw new Error("TURN_UPSTREAM_ERROR");
    const iceServers = parseIceServers(await response.json());
    if (!iceServers) throw new Error("TURN_INVALID_RESPONSE");
    return Response.json({ iceServers }, { headers });
  } catch {
    // Never return provider URLs, errors or the management API key to the browser.
    return Response.json({ error: "TURN_UNAVAILABLE" }, { status: 502, headers });
  }
}
