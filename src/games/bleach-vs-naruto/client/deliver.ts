import type { Packet } from "../logic/fight-relay";

// The same-origin player consumes confirmed frame pairs synchronously.
// An older player has no listener, so keep its postMessage transport.
export function deliver(frame: HTMLIFrameElement | null, packet: Packet) {
  if (!frame) return;
  if (packet[0] === "FRAME" && (packet[1] === 9 || packet[1] === 10)) {
    const event = new CustomEvent("fight-frame", { detail: packet, cancelable: true });
    if (!frame.dispatchEvent(event)) return;
  }
  frame.contentWindow?.postMessage(packet, location.origin);
}
