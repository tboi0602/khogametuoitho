type SignalingPeer = {
  readonly destroyed: boolean;
  readonly disconnected: boolean;
  reconnect(): void;
  on(event: "open" | "disconnected", listener: () => void): unknown;
};

/**
 * PeerJS does not come back by itself after losing its signaling server, and a
 * host that stays away cannot be found by new or returning guests. The data
 * channels already open are not touched.
 */
export function keepSignaling(peer: SignalingPeer) {
  let delay = 1000;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const again = () => {
    clearTimeout(retry);
    retry = undefined;
    if (!stopped && !peer.destroyed && peer.disconnected) peer.reconnect();
  };
  peer.on("open", () => { delay = 1000; });
  peer.on("disconnected", () => {
    if (stopped || peer.destroyed) return;
    clearTimeout(retry);
    retry = setTimeout(again, delay);
    delay = Math.min(delay * 2, 10_000);
  });
  if (typeof window !== "undefined") window.addEventListener("online", again);
  return () => {
    stopped = true;
    clearTimeout(retry);
    if (typeof window !== "undefined") window.removeEventListener("online", again);
  };
}
