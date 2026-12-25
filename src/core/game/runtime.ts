import { connectionOf } from "../../games/connections";
import { createPairRuntime, usesPairServer } from "../network/pair-runtime";
import type { CreateContext, GameRules } from "./contracts";
import type { Transport } from "../network/transport";
import { PROTOCOL_VERSION } from "../protocol/messages";

type Config<S, A, V, C> = CreateContext<C> & {
  rules: GameRules<S, A, V, C>;
  group?: {game:string;settings:unknown;previous?:unknown};
  mode: "local" | "host" | "guest";
  playerId: string;
  sessionId: string;
  transport?: Transport | null;
  // Safe only for full snapshots or cumulative updates that include every
  // change since the receiver's last acknowledgement.
  // "cumulative" allows event-driven turns to go quiet without a stall timer.
  replaceable?: boolean | "cumulative";
  allowAction?(action: A, state: S): boolean;
  onStale?(waiting: boolean): void;
  // Only games with identical, public views can share encoded data between peers.
  publicView?: boolean;
  // Optional, negotiated per guest. Sync always sends a complete view.
  codec?: { id: string; encode(view: V): unknown; decode(raw: unknown): V | null };
  onView(view: V): void;
};

/**
 * How this screen takes part, so no game works it out itself.
 * `serverHosted`: the Worker runs the match. `remote`: the state arrives from elsewhere.
 */
export function matchRole(game: string, mode: "local" | "host" | "guest", players: number) {
  const serverHosted = mode !== "local" && usesPairServer(game, players);
  return { serverHosted, remote: mode === "guest" || serverHosted };
}

// The caller owns rendering and the clock; this owns authority and message routing.
export function createGameRuntime<S, A, V, C>(config: Config<S, A, V, C>) {
  const { rules, mode, transport, playerId, sessionId, matchId } = config;
  if(config.group && matchRole(config.group.game,mode,config.players.length).serverHosted){
    // A "pair" room takes the plain roster, without settings.
    const group = connectionOf(config.group.game)?.cloud?.room === "pair" ? undefined : config.group;
    return createPairRuntime<V>(config.group.game,sessionId,matchId,config.players,playerId,config.onView,undefined,group);
  }
  let players = config.players;
  if (mode === "host" && !transport?.sendTo) throw new Error("Host transport requires sendTo");
  const state = mode === "guest" ? null : rules.create(config);
  let revision = 0;
  let received = -1;
  let lastSnapshot = performance.now();
  let stale = false;
  let codecConfirmed = false;
  let syncAttempts = 0;
  let disposed = false;
  const envelope = { protocol: PROTOCOL_VERSION, sessionId, matchId };
  const compact = new Set<string>();
  const publish = () => {
    if (state === null || disposed) return;
    revision++;
    const local = rules.getPlayerView(state, playerId);
    config.onView(local);
    if (mode !== "host") return;
    const shared = config.publicView ? new Map<string, object>() : undefined;
    for (const player of players) {
      if (player.id === playerId) continue;
      const codec = compact.has(player.id) ? config.codec : undefined;
      const key = codec?.id ?? "";
      let packet = shared?.get(key);
      if (!packet) {
        const view = shared ? local : rules.getPlayerView(state, player.id);
        packet = {
          ...envelope, type: "GAME_STATE", ...(config.replaceable && { replaceable: true }),
          payload: codec ? { seq: revision, codec: codec.id, view: codec.encode(view) } : { seq: revision, view },
        };
        shared?.set(key, packet);
      }
      transport!.sendTo!(player.id, packet);
    }
  };
  const apply = (id: string, raw: unknown, now: number) => {
    if (state === null || !players.some((p) => p.id === id)) return;
    const action = rules.parseAction(raw);
    if (action !== null && config.allowAction?.(action, state) !== false && rules.apply(state, id, action, now) && rules.mode === "turn-based") publish();
  };
  let retry: ReturnType<typeof setInterval> | undefined;
  const unsubscribe = transport?.subscribe((raw) => {
    if (disposed || !raw || typeof raw !== "object") return;
    const message = raw as Record<string, unknown>;
    if (message.protocol !== PROTOCOL_VERSION || message.sessionId !== sessionId || message.matchId !== matchId) return;
    if (mode === "host" && typeof message.senderId === "string" && message.senderId !== playerId && players.some((p) => p.id === message.senderId)) {
      if (message.type === "GAME_ACTION") apply(message.senderId, message.payload, performance.now());
      if (message.type === "GAME_SYNC" && state !== null) {
        const requested = (message.payload as { codec?: unknown } | null)?.codec;
        if (config.codec && requested === config.codec.id) compact.add(message.senderId);
        else compact.delete(message.senderId);
        // The answer to a request is not marked replaceable, so it is never dropped.
        transport!.sendTo!(message.senderId, {
          ...envelope, type: "GAME_STATE",
          payload: { seq: ++revision, view: rules.getPlayerView(state, message.senderId) },
        });
      }
    }
    if (mode === "guest" && message.type === "GAME_STATE" && message.payload && typeof message.payload === "object") {
      const payload = message.payload as { seq: number; view: V; codec?: string };
      if (Number.isSafeInteger(payload.seq) && payload.seq > received && "view" in payload) {
        let view = payload.view;
        if (payload.codec !== undefined) {
          if (!config.codec || config.codec.id !== payload.codec) return;
          const decoded = config.codec.decode(payload.view);
          if (decoded === null) return;
          view = decoded;
          codecConfirmed = true;
        }
        received = payload.seq;
        lastSnapshot = performance.now();
        if (stale) { stale = false; config.onStale?.(false); }
        if (config.replaceable !== true && retry !== undefined) { clearInterval(retry); retry = undefined; }
        config.onView(view);
      }
    }
  });
  // A recovered channel may have dropped updates: ask for the whole view at once.
  const unlink = mode === "guest" ? transport?.subscribeLink?.((up) => {
    if (!up || disposed) return;
    lastSync = performance.now();
    transport.send({ ...envelope, type: "GAME_SYNC", payload: config.codec ? { codec: config.codec.id } : {} });
  }) : undefined;
  // Retry covers a guest mounting before the host subscribes (especially turn-based games).
  let lastSync = -Infinity;
  const sync = () => {
    const now = performance.now();
    const quiet = now - lastSnapshot;
    if (config.replaceable === true && quiet >= 3000 && !stale) {
      stale = true;
      config.onStale?.(true);
    }
    // A guest can mount before its host. A full unsolicited state proves
    // connectivity, but does not acknowledge the initial codec negotiation.
    const negotiating = config.codec && !codecConfirmed && syncAttempts < 3;
    if (stale ? now - lastSync < 3000 : received >= 0 && !negotiating) return;
    syncAttempts++;
    lastSync = now;
    transport?.send({ ...envelope, type: "GAME_SYNC", payload: config.codec ? { codec: config.codec.id } : {} });
  };
  if (mode === "guest" && received < 0) retry = setInterval(sync, 500);
  if (mode === "guest") sync();
  else publish();
  return {
    state,
    restart: undefined,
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
    dispose() { disposed = true; unlink?.(); unsubscribe?.(); if (retry !== undefined) clearInterval(retry); },
  };
}
