// Turn-based matches run on the Cloudflare room server ("mixed"). Realtime
// games keep the lobby's WebRTC channel. "p2p" keeps every game on WebRTC,
// and is the default of `next dev`, which does not run the Worker.
// The preview values are for the standalone compatibility builds only.
const BUILDS = ["mixed", "p2p", "preview-pair", "preview-groups", "preview-fight"] as const;
const build = BUILDS.find(name => name === process.env.NEXT_PUBLIC_MATCH_TRANSPORT);
export const matchTransport = build ?? (process.env.NODE_ENV === "development" ? "p2p" : "mixed");

const TURN_GAMES = ["caro", "tien-len", "ve-doan-tu"];
export const isTurnGame = (game: string) => TURN_GAMES.includes(game);

export const fightServerPreview = matchTransport === "preview-fight";
