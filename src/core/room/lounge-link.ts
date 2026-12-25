// Messages of a game-owned lounge: guests send actions, the host sends the room's view.
import type { Transport } from "../network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "../protocol/messages";

type Handlers = {
  /** Host: an action from a seated, connected member. */
  onAction(sender: string, payload: unknown): void;
  /** Guest: the host's latest view, still to be checked by the game. */
  onState(view: unknown): void;
};

/** `channel` keeps one game's lounge apart from matches on the same room connection. */
export function loungeLink(
  transport: Transport | null | undefined,
  { session, channel, host }: { session: () => string; channel: string; host: boolean },
  members: () => readonly { id: string; connected: boolean }[],
) {
  const envelope = () => ({ protocol: PROTOCOL_VERSION, sessionId: session(), matchId: channel });
  const state = (seq: number, view: unknown) =>
    ({ ...envelope(), type: "GAME_STATE", replaceable: true, payload: { seq, view } });
  return {
    action(payload: unknown) {
      transport?.send({ ...envelope(), type: "GAME_ACTION", payload });
    },
    broadcast(seq: number, view: unknown) {
      transport?.send(state(seq, view));
    },
    sendView(to: string, seq: number, view: unknown) {
      transport?.sendTo?.(to, state(seq, view));
    },
    subscribe(handlers: Handlers) {
      return transport?.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (!message || !("matchId" in message) || message.matchId !== channel || message.sessionId !== session()) return;
        if (host && message.type === "GAME_ACTION") {
          const sender = (raw as { senderId?: string }).senderId;
          if (sender && members().some((m) => m.id === sender && m.connected)) handlers.onAction(sender, message.payload);
        } else if (!host && message.type === "GAME_STATE") {
          handlers.onState((message.payload as { view?: unknown }).view);
        }
      });
    },
  };
}
