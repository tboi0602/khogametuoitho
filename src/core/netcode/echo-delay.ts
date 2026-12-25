import { getRoomRtt } from "../network/ping";
import type { Transport } from "../network/transport";

// Cloud rooms measure their own round trip; P2P rooms measure it on the channel.
let serverRtt: number | undefined;
export const noteServerRtt = (ms: number | undefined) => { serverRtt = ms; };

/** Seconds from a key press until the host's answer is back on this screen. */
export function echoDelay(transport: Transport | null | undefined, serverHosted: boolean) {
  const rtt = serverHosted ? serverRtt : transport ? getRoomRtt(transport) : undefined;
  // Plus the host's wait for its next step and publish.
  return (rtt ?? 100) / 1000 + 0.04;
}
