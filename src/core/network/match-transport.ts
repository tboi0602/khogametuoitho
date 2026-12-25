// In "mixed" builds each room picks, per game, the Cloudflare room server or the
// lobby's WebRTC channel (see room-connection.ts). "p2p" keeps every game on WebRTC,
// and is the default of `next dev`, which does not run the Worker.
// The preview values are for the standalone compatibility builds only.
const BUILDS = ["mixed", "p2p", "preview-pair", "preview-groups", "preview-fight"] as const;
const build = BUILDS.find(name => name === process.env.NEXT_PUBLIC_MATCH_TRANSPORT);
export const matchTransport = build ?? (process.env.NODE_ENV === "development" ? "p2p" : "mixed");

