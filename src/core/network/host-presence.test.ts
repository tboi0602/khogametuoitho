import { describe, expect, it } from "vitest";
import { parseProtocolMessage } from "../protocol/messages";
import { announceHostPresence } from "./host-presence";

function setup() {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" as DocumentVisibilityState });
  const sent: unknown[] = [], greeted: unknown[] = [];
  const presence = announceHostPresence({ send: (message) => sent.push(message) }, () => "room-1", page);
  const show = (state: DocumentVisibilityState) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  const late = () => presence.greet({ send: (message) => greeted.push(message) });
  const away = (messages: unknown[]) => messages.map((raw) => {
    const message = parseProtocolMessage(raw);
    return message?.type === "HOST_AWAY" && message.sessionId === "room-1" ? message.payload.away : "rejected";
  });
  return { presence, show, late, sent, greeted, away };
}

describe("host presence", () => {
  it("tells guests when the host hides the tab and when they come back", () => {
    const { show, sent, away } = setup();
    show("hidden");
    show("visible");
    expect(away(sent)).toEqual([true, false]);
  });

  it("tells a guest who arrives while the host is away, and only then", () => {
    const { show, late, greeted, away } = setup();
    late();
    show("hidden");
    late();
    expect(away(greeted)).toEqual([true]);
  });

  it("says nothing after the room closes", () => {
    const { presence, show, sent } = setup();
    presence.stop();
    show("hidden");
    expect(sent).toEqual([]);
  });
});
