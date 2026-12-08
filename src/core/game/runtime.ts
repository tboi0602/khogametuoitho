import type { CreateContext, GameRules } from "./contracts";
import type { Transport } from "../network/transport";
import { PROTOCOL_VERSION } from "../protocol/messages";

type Config<S, A, V, C> = CreateContext<C> & {
  rules: GameRules<S, A, V, C>;
  mode: "local" | "host" | "guest";
  playerId: string;
  sessionId: string;
  transport?: Transport | null;
  onView(view: V): void;
};

// The caller owns rendering and the clock; this owns authority and message routing.
export function createGameRuntime<S, A, V, C>(config: Config<S, A, V, C>) {
  const { rules, mode, transport, playerId, sessionId, matchId } = config;
  let players = config.players;
  if (mode === "host" && !transport?.sendTo) throw new Error("Host transport requires sendTo");
  const state = mode === "guest" ? null : rules.create(config);
  let revision = 0;
  let received = -1;
  let disposed = false;
  const envelope = { protocol: PROTOCOL_VERSION, sessionId, matchId };
  const publish = () => {
    if (state === null || disposed) return;
    revision++;
    config.onView(rules.getPlayerView(state, playerId));
    if (mode === "host") for (const player of players) {
      if (player.id !== playerId) transport!.sendTo!(player.id, {
        ...envelope, type: "GAME_STATE", payload: { seq: revision, view: rules.getPlayerView(state, player.id) },
      });
    }
  };
  const apply = (id: string, raw: unknown, now: number) => {
    if (state === null || !players.some((p) => p.id === id)) return;
    const action = rules.parseAction(raw);
    if (action !== null && rules.apply(state, id, action, now) && rules.mode === "turn-based") publish();
  };
  const unsubscribe = transport?.subscribe((raw) => {
    if (disposed || !raw || typeof raw !== "object") return;
    const message = raw as Record<string, unknown>;
    if (message.protocol !== PROTOCOL_VERSION || message.sessionId !== sessionId || message.matchId !== matchId) return;
    if (mode === "host" && typeof message.senderId === "string" && message.senderId !== playerId && players.some((p) => p.id === message.senderId)) {
      if (message.type === "GAME_ACTION") apply(message.senderId, message.payload, performance.now());
      if (message.type === "GAME_SYNC") publish();
    }
    if (mode === "guest" && message.type === "GAME_STATE" && message.payload && typeof message.payload === "object") {
      const payload = message.payload as { seq: number; view: V };
      if (Number.isSafeInteger(payload.seq) && payload.seq > received && "view" in payload) {
        received = payload.seq;
        config.onView(payload.view);
      }
    }
  });
  // Retry covers a guest mounting before the host subscribes (especially turn-based games).
  const sync = () => { if (received < 0) transport?.send({ ...envelope, type: "GAME_SYNC", payload: {} }); };
  const retry = mode === "guest" ? setInterval(sync, 500) : undefined;
  if (mode === "guest") sync();
  else publish();
  return {
    state,
    setPlayers(next: readonly typeof players[number][]) { if (!disposed) players = [...next]; },
    dispatch(action: A, id = playerId, now = performance.now()) {
      if (disposed) return;
      if (mode === "guest") transport?.send({ ...envelope, type: "GAME_ACTION", payload: action });
      else if (mode === "local" || id === playerId) apply(id, action, now);
    },
    step(dt: number, now: number) {
      if (disposed || state === null) return;
      if (rules.mode === "realtime") rules.step(state, dt, now);
      else {
        const deadline = rules.getNextDeadline?.(state);
        if (deadline != null && now >= deadline) { rules.onDeadline?.(state, now); publish(); }
      }
    },
    publish,
    dispose() { disposed = true; unsubscribe?.(); if (retry !== undefined) clearInterval(retry); },
  };
}
