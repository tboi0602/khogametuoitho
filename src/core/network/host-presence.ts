import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "./transport";

type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

/**
 * A browser pauses a hidden tab, and a P2P match waits for its host. The host says
 * so, and guests show why. The room screen runs this for every game.
 */
export function announceHostPresence(
  guests: Pick<Transport, "send">,
  sessionId: () => string | undefined,
  page: Page = document,
) {
  const notice = () => ({ type: "HOST_AWAY", protocol: PROTOCOL_VERSION, sessionId: sessionId(), payload: { away: page.visibilityState === "hidden" } });
  const changed = () => guests.send(notice());
  page.addEventListener("visibilitychange", changed);
  return {
    /** A guest who joins or returns while the host is away has missed the change. */
    greet(guest: Pick<Transport, "send">) { if (page.visibilityState === "hidden") guest.send(notice()); },
    stop() { page.removeEventListener("visibilitychange", changed); },
  };
}
