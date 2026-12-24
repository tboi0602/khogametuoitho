// Normal builds reuse the room's WebRTC channel. Worker protocols are
// opt-in for the standalone compatibility previews only.
const build = process.env.NEXT_PUBLIC_MATCH_TRANSPORT;
export const matchTransport =
  build === "preview-pair" || build === "preview-groups" || build === "preview-fight"
    ? build
    : "p2p";

export const fightServerPreview = matchTransport === "preview-fight";
