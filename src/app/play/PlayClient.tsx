"use client";

import { usePolicy, refreshPolicy, policyNow, policyStatus } from "@/core/release/client";
import { available, canPlay, canSeat, localKey, lockedText } from "@/core/release/policy";
import Link from "next/link";
import { takeQuickJoin } from "@/core/room/quick-join";
import { announcePartyRoom, takePartyEntry } from "@/core/party/party-session";
import { playUrl, readPlayIntent } from "@/core/room/play-url";
import ReportProblem from "@/components/ReportProblem";
import { playerCounts } from "@/core/release/player-counts";
import RoomRulesEditor from "@/components/RoomRulesEditor";
import { returnToLounge, setAppearance } from "@/core/room/room";
import { preserveMatchSettings } from "@/core/room/preserve-match-settings";
import { createRematchRequest } from "@/core/room/rematch-request";
import { createLobbyKick } from "@/core/room/lobby-kick";
import { hasPersistentMatches, resumesAfterDrop as resumes } from "@/games/connections";
import { enterRoomFullscreen, useRoomBrowser } from "@/core/room/use-room-browser";
import { leaveRoomFullscreen } from "@/core/room/room-fullscreen";
import loungeStyles from "./lounge.module.css";
import { sessionLifetime } from "@/core/room/session-lifetime";
import { RoundQueueList } from "@/components/RoundQueueList";
import { useRouter, useSearchParams } from "next/navigation";
import { PairStatus } from "@/components/PairStatus";
import { pickConnection } from "@/core/network/connection-options";
import { readConnections, setRoomConnection, usesFightServer } from "@/core/network/room-connection";
import { usesPairServer } from "@/core/network/pair-runtime";
import { NetworkPing } from "@/components/NetworkPing";
import { VoicePanel } from "@/components/VoicePanel";
import { useVoice } from "@/core/voice/use-voice";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { Peer } from "peerjs";
import { ArrowLeft, Check, Copy, GameController, LinkSimple, Users, WifiHigh, X } from "@phosphor-icons/react";
import type { Player } from "@/core/game/contracts";
import type { PeerHost } from "@/core/network/peer-adapter";
import { monitorPerformance } from "@/core/game/performance-monitor";
import type { Transport } from "@/core/network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import type { GameClientModule } from "@/core/game/client";
import { useClassicSkin } from "./useClassicSkin";
import { StatusChip } from "@/components/StatusChip";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import { AnimalPeek } from "@/components/avatars/AnimalFigure";
import { getGame } from "@/games/catalog";
import { gameLoaders } from "@/games/loaders.client";
import { SEAT_COLORS, addMember, canStartRoom, createRoomCode, getRematchRoom, hostPeerId, markAway, normalizeRoomCode, randomId, restoreMember, roomPlayers, setCharacter, startFromCharacterSelect, withoutAway, type RoomMember, type RoomState } from "@/core/room/room";
import { ConnectionToast } from "@/components/ConnectionToast";
import { ThemedRoomEntry } from "@/components/room/ThemedRoomEntry";
import { announceHostPresence } from "@/core/network/host-presence";
import { createResumableTransport } from "@/core/network/resumable-transport";
import { holdSeat } from "@/core/network/seat-key";
import { admitQueue, disconnectRoomMember, enqueueForNextRound } from "@/core/room/round-queue";
import { isTankCharacter, type TankCharacter } from "@/games/tank-maze/client/rendering/characters/tank/characters";

/** How long the host keeps the seat of a dropped player. */
const AWAY_GRACE_MS = 30_000;

type Screen = "setup" | "connecting" | "lobby" | "character" | "game" | "error";
type GameStart = { matchId: string; seed: number; players: Player[] };

function cleanName(value: string) {
  return value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export default function PlayClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [debugPerformance] = useState(() => searchParams.get("perf") === "1");
  useEffect(() => {
    if (debugPerformance) return monitorPerformance();
  }, [debugPerformance]);
  // Old invite links have no ?game=; they were all Bắn xe tăng.
  const gameId = searchParams.get("game") ?? "tank-maze";
  const game = getGame(gameId);
  const policy = usePolicy();
  const modes = available(policy, gameId);
  const roomOpen = modes.max > 0;
  const loadGame = game ? gameLoaders[game.id] : undefined;
  const [gameModule, setGameModule] = useState<GameClientModule | null>(null);
  const [options, setOptions] = useState<unknown>(null);
  const [rulesConfig, setRulesConfig] = useState<unknown>(null);
  const initialRoom = normalizeRoomCode(searchParams.get("room") ?? "");
  const supportsLocal = !!game?.localPlayers.length;
  const initialMode = game?.online === false ? "local" : readPlayIntent(new URLSearchParams(searchParams.toString()), supportsLocal);
  const [screen, setScreen] = useState<Screen>("setup");
  const [intent, setIntent] = useState<"choose" | "local" | "create" | "join">(initialMode);
  const [name, setName] = useState("");
  const [remember, setRemember] = useState(false);
  const [localPlayers, setLocalPlayers] = useState(game?.localPlayers[0] ?? 2);
  const guestsRef = useRef(new Map<string, Transport>());
  const kickRef = useRef<((id: string) => void) | null>(null);
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [room, setRoom] = useState<RoomState | null>(null);
  useRoomBrowser(!!room && intent !== "local");
  const roomRef = useRef<RoomState | null>(null);
  const preparingFight = gameId === "bleach-vs-naruto" && !!room && (screen === "lobby" || screen === "game");
  useEffect(() => {
    if (!preparingFight) return;
    const cancel = new AbortController();
    void import("@/games/bleach-vs-naruto/client/lobby-load")
      .then(({ prepareLobby }) => prepareLobby(AbortSignal.any([cancel.signal, AbortSignal.timeout(30000)])))
      .catch(() => { }); // Optional prefetch. The player retries on a cache miss.
    return () => cancel.abort();
  }, [preparingFight]);
  const [playerId, setPlayerId] = useState("");
  const [transport, setTransport] = useState<Transport | null>(null);
  const transportRef = useRef<Transport | null>(null);
  const hostRef = useRef<PeerHost | null>(null);
  const guestPeerRef = useRef<Peer | null>(null);
  const unsubscribeRef = useRef<Array<() => void>>([]);
  const connectionAttemptRef = useRef<AbortController | null>(null);
  const connectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [gameStart, setGameStart] = useState<GameStart | null>(null);
  const [localCharacterReady, setLocalCharacterReady] = useState<string[]>([]);
  const activeMatchRef = useRef<GameStart | null>(null);
  const rematchRequest = useRef(createRematchRequest());
  const ownPlayerIdRef = useRef("");
  const [directOnly, setDirectOnly] = useState(false);
  const [linkDown, setLinkDown] = useState(false);
  const [hostAway, setHostAway] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("kgt-player-name");
    // Reading the optional browser preference happens after hydration by design.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) { setName(saved); setRemember(true); }
  }, []);

  const setRoomBoth = useCallback((next: RoomState) => {
    roomRef.current = next;
    setRoomConnection(next);
    setRoom(next);
  }, []);

  const cleanup = useCallback(() => {
    kickRef.current = null;
    connectionAttemptRef.current?.abort();
    connectionAttemptRef.current = null;
    if (connectionTimerRef.current) clearTimeout(connectionTimerRef.current);
    connectionTimerRef.current = null;
    const leaving = roomRef.current;
    const channel = transportRef.current;
    const host = hostRef.current;
    const peer = guestPeerRef.current;
    const guests = [...guestsRef.current.values()];
    // Tell the other side this is on purpose, so nobody waits for a return.
    // A Lật Đật guest keeps the seat across a reload, so only its exit button says goodbye.
    const goodbye = !!leaving && !!channel && resumes(leaving.gameId);
    if (goodbye && (host || leaving.gameId !== "lat-dat")) channel.send({ type: "LEAVE", protocol: PROTOCOL_VERSION, sessionId: leaving.sessionId, payload: {} });
    unsubscribeRef.current.forEach((unsubscribe) => unsubscribe());
    unsubscribeRef.current = [];
    transportRef.current = null;
    hostRef.current = null;
    guestPeerRef.current = null;
    guestsRef.current.clear();
    holdSeat(undefined);
    const shut = () => {
      channel?.close();
      guests.forEach((guest) => guest.close());
      host?.close();
      peer?.destroy();
    };
    // Closing at once can cut off the goodbye still in the send buffer.
    if (goodbye) setTimeout(shut, 250);
    else shut();
    setLinkDown(false);
    setHostAway(false);
    activeMatchRef.current = null;
    ownPlayerIdRef.current = "";
    roomRef.current = null;
    setRoomConnection(null);
    setRoom(null);
    setGameStart(null);
    setTransport(null);
    leaveRoomFullscreen();
  }, []);

  const connectionLifetime = useRef<ReturnType<typeof sessionLifetime> | null>(null);
  connectionLifetime.current ??= sessionLifetime();
  useEffect(() => {
    const lifetime = connectionLifetime.current!;
    lifetime.retain();
    return () => lifetime.release(cleanup);
  }, [cleanup]);

  useEffect(() => {
    if (!room || transport || screen === "connecting" || screen === "setup" || screen === "error") return;
    // Allow the retained transport to recover during effect replay first.
    const timer = setTimeout(() => {
      leaveRoomFullscreen();
      roomRef.current = null;
      setRoom(null);
      setGameStart(null);
      setError("Kết nối phòng đã đóng khi cập nhật trang. Chủ phòng cần tạo phòng mới để cả nhóm kết nối lại.");
      setScreen("error");
    }, 0);
    return () => clearTimeout(timer);
  }, [room, transport, screen]);

  const historyReady = useRef(false);
  const replacingHistory = useRef(false);
  const previousScreen = useRef<Screen>("setup");
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      if ((params.get("game") ?? "tank-maze") !== gameId) return;
      // A history entry cannot restore a closed WebRTC session or an old match.
      cleanup();
      roomRef.current = null;
      setRoom(null);
      setGameStart(null);
      setError("");
      setRoomCode(normalizeRoomCode(params.get("room") ?? ""));
      setIntent(game?.online === false ? "local" : readPlayIntent(params, supportsLocal));
      setScreen("setup");
      replacingHistory.current = true;
      window.history.replaceState(window.history.state, "", playUrl(gameId, readPlayIntent(params, supportsLocal), "setup", params.get("room") ?? undefined));
    };
    window.addEventListener("popstate", onPopState);
    const onPageHide = () => {
      const leaving = roomRef.current;
      if (leaving && resumes(leaving.gameId) && (hostRef.current || leaving.gameId !== "lat-dat")) {
        transportRef.current?.send({ type: "LEAVE", protocol: PROTOCOL_VERSION, sessionId: leaving.sessionId, payload: {} });
      }
      transportRef.current?.close();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [cleanup, gameId, game?.online, supportsLocal]);

  useEffect(() => {
    const step = screen === "error" ? "setup" : screen;
    const code = room?.code ?? (intent === "join" ? new URLSearchParams(window.location.search).get("room") ?? undefined : undefined);
    const url = playUrl(gameId, intent, step, code);
    const replace = !historyReady.current || replacingHistory.current || previousScreen.current === "connecting" || screen === "error";
    if (window.location.pathname + window.location.search !== url) {
      if (replace) window.history.replaceState(window.history.state, "", url);
      else window.history.pushState(null, "", url);
    }
    historyReady.current = true;
    replacingHistory.current = false;
    previousScreen.current = screen;
  }, [gameId, intent, screen, room?.code]);

  useEffect(() => {
    let alive = true;
    loadGame?.().then(({ default: loaded }) => {
      if (!alive) return;
      setGameModule(loaded);
      setOptions(loaded.defaultOptions);
      const storageKey = `kgt-room-rules:${gameId}:v1`;
      let savedRules: unknown = null;
      try { const raw = localStorage.getItem(storageKey); if (raw) savedRules = JSON.parse(raw); } catch { savedRules = null; }
      const initial = savedRules ?? loaded.defaultRulesConfig ?? null;
      setRulesConfig(loaded.freshRules?.(initial) ?? initial);
    });
    return () => { alive = false; };
  }, [gameId, loadGame]);

  const persistRules = (value: unknown) => {
    if (typeof window === "undefined" || value == null) return;
    try { localStorage.setItem(`kgt-room-rules:${gameId}:v1`, JSON.stringify(gameModule?.freshRules?.(value) ?? value)); } catch { /* Storage may be disabled or full. */ }
  };

  const beginConnection = () => {
    cleanup();
    // Only create/join use this path. Ask while the player's gesture is still fresh.
    void enterRoomFullscreen().catch(() => {});
    roomRef.current = null;
    setRoom(null);
    const controller = new AbortController();
    connectionAttemptRef.current = controller;
    setError(""); setScreen("connecting");
    connectionTimerRef.current = setTimeout(() => {
      cleanup();
      setError("Không nhận được phản hồi từ phòng sau 20 giây. Kiểm tra mã phòng, yêu cầu chủ phòng giữ tab mở rồi thử lại. Nếu vẫn lỗi, hãy thử mạng khác; kết nối trực tiếp có thể bị NAT hoặc tường lửa chặn.");
      setScreen("error");
    }, 20_000);
    return controller.signal;
  };

  const finishConnection = () => {
    if (connectionTimerRef.current) clearTimeout(connectionTimerRef.current);
    connectionTimerRef.current = null;
  };

  const persistName = (value: string) => {
    if (remember) localStorage.setItem("kgt-player-name", value);
    else localStorage.removeItem("kgt-player-name");
  };

  const beginLocal = async () => {
    if (!canPlay(await refreshPolicy(), gameId, localKey(localPlayers))) return;
    const playerName = cleanName(name) || "Người chơi 1";
    persistName(playerName);
    const players: Player[] = Array.from({ length: localPlayers }, (_, seat) => ({ id: `local-${seat + 1}`, name: seat === 0 ? playerName : `Người chơi ${seat + 1}`, seat }));
    setPlayerId(players[0].id);
    setGameStart({ matchId: randomId("match"), seed: Math.floor(Math.random() * 1_000_000), players });
    setLocalCharacterReady([]);
    setScreen(gameModule?.PreMatch ? "character" : "game");
  };

  /** `party` opens the room for the shared room's group, under the name used there. */
  const beginCreate = async (party?: { name: string }) => {
    if (!game) return;
    const playerName = cleanName(party?.name ?? name);
    if (!playerName) { setError("Hãy nhập tên trước khi tạo phòng."); return; }
    if (party) setName(playerName);
    else persistName(playerName);
    const savedConnections = readConnections();
    const signal = beginConnection();
    try {
      const allowed = available(await refreshPolicy(), gameId);
      if (signal.aborted) return;
      if (!allowed.max) throw new Error("Game đang tạm khóa phòng online.");
      const connection = pickConnection(gameId, (await savedConnections)[gameId]);
      const { createPeerHost } = await import("@/core/network/peer-adapter");
      let code = createRoomCode();
      let host: PeerHost | null = null;
      for (let attempt = 0; attempt < 3 && !host; attempt += 1) {
        try { host = await createPeerHost(hostPeerId(code), signal); }
        catch (cause) {
          if (signal.aborted || attempt === 2) throw cause;
          code = createRoomCode();
        }
      }
      if (!host) throw new Error("Không tạo được địa chỉ phòng.");
      if (signal.aborted) { host.close(); return; }
      setDirectOnly(host.directOnly);
      hostRef.current = host;
      const seats=gameId==="lat-dat"?await import("@/games/lat-dat/client/return-seat"):null;
      const hostId = seats ? await seats.seatId(code,await seats.seatProof(code)) ?? randomId("player") : randomId("player");
      if(signal.aborted){host.close();return;}
      const departed=new Set<string>();
      ownPlayerIdRef.current = hostId;
      setPlayerId(hostId); setRoomCode(code);
      const initialRoomState: RoomState = {
        code, sessionId: randomId("session"), gameId, phase: "waiting", minPlayers: Math.max(allowed.online[0], gameModule?.roomMinimum?.(rulesConfig) ?? 1), maxPlayers: Math.min(allowed.max, gameModule?.roomCapacity?.(rulesConfig) ?? game.maxPlayers),
        members: [{ id: hostId, name: playerName, seat: 0, host: true, connected: true }],
        rulesConfig,
        connection,
      };
      setRoomBoth(initialRoomState);

      // One hub fans host messages out to every guest and tags guest messages with their player id.
      const guests = guestsRef.current;
      const hubListeners = new Set<(message: unknown) => void>();
      const hub: Transport = {
        status: "connected",
        send: (message) => guests.forEach((guestTransport) => guestTransport.send(message)),
        health: async id => id ? guests.get(id)?.health?.() : undefined,
        sendTo: (id, message) => guests.get(id)?.send(message),
        subscribe: (listener) => { hubListeners.add(listener); return () => { hubListeners.delete(listener); }; },
        subscribeStatus: (listener) => { listener("connected"); return () => { }; },
        close: () => { guests.forEach((guestTransport) => guestTransport.close()); guests.clear(); hubListeners.clear(); },
      };
      transportRef.current = hub; setTransport(hub);
      const presence = announceHostPresence(hub, () => roomRef.current?.sessionId);
      unsubscribeRef.current.push(presence.stop);
      const broadcastRoom = (updated: RoomState) => { setRoomBoth(updated); hub.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated }); };

      const resumable = resumes(gameId);
      const seatTokens = new Map<string, string>();
      const graces = new Map<string, ReturnType<typeof setTimeout>>();
      const keepSeat = (id: string) => { clearTimeout(graces.get(id)); graces.delete(id); };
      const moderation = createLobbyKick(hostId, guests, seatTokens, keepSeat, broadcastRoom);
      kickRef.current = id => {
        const current = roomRef.current;
        if (current && current.sessionId === initialRoomState.sessionId && !signal.aborted) moderation.kick(current, id);
      };
      unsubscribeRef.current.push(() => graces.forEach((timer) => clearTimeout(timer)));
      const setAway = (id: string, away: boolean) => {
        const current = roomRef.current;
        if (!current) return;
        const updated = markAway(current, id, away);
        if (updated !== current) broadcastRoom(updated);
      };
      const release = (leftId: string) => {
        keepSeat(leftId);
        const current = roomRef.current;
        if (!current || ![...current.members, ...(current.queue ?? [])].some((member) => member.id === leftId)) return;
        // A running match never ends or gives the seat away: it waits for its owner.
        if (resumable && (current.phase === "playing" || current.phase === "finished")) return setAway(leftId, true);
        broadcastRoom(disconnectRoomMember(current, leftId));
      };

      const stopConnections = host.onConnection((nextTransport) => {
        const guestId = () => [...guests].find(([, item]) => item === nextTransport)?.[0];
        let closed=false;
        const stopMessages = nextTransport.subscribe(async (raw) => {
          const message = parseProtocolMessage(raw);
          const identity=seats && message?.type==="HELLO" ? await seats.seatId(code,message.payload.resumeToken) : null;
          if(closed||signal.aborted)return;
          const current = roomRef.current;
          if (!message || !current) return;
          if (message.type === "ROOM_LOOKUP") {
            if (message.roomCode === current.code) {
              nextTransport.send({ type: "ROOM_GAME", protocol: PROTOCOL_VERSION, roomCode: current.code, payload: { gameId: current.gameId } });
            }
            return;
          }
          const senderId = guestId();
          if (!senderId && moderation.reject(nextTransport, current.sessionId, message.type === "HELLO" ? message.payload.rejoin : undefined)) return;
          if (senderId && raw && typeof raw === "object") hubListeners.forEach((listener) => listener({ ...raw, senderId }));
          if(message.type==="LEAVE" && message.sessionId===current.sessionId && senderId) {
            if (seats) departed.add(senderId);
            if(resumable){
              guests.delete(senderId);
              release(senderId);
              nextTransport.close();
              return;
            }
          }
          if (message.type === "HELLO") {
            if (senderId) return;
            if (message.payload.gameId !== current.gameId) return;
            // The same browser tab coming back after a drop takes its own seat again.
            // A reloaded or reopened page only takes a seat that nobody is using.
            const claim = message.payload.rejoin ?? message.payload.remembered;
            const owner = resumable && claim ? seatTokens.get(claim) : undefined;
            const inUse = !message.payload.rejoin && [...current.members, ...(current.queue ?? [])].some((member) => member.id === owner && member.connected && !member.away);
            const returning = inUse ? undefined : owner;
            if (returning) {
              const old = guests.get(returning);
              guests.delete(returning);
              old?.close();
              keepSeat(returning);
              if ([...current.members, ...(current.queue ?? [])].some((member) => member.id === returning)) {
                const restored = restoreMember(current, returning);
                guests.set(returning, nextTransport);
                nextTransport.send({ type: "WELCOME", protocol: PROTOCOL_VERSION, sessionId: restored.sessionId, payload: { playerId: returning, resumeToken: claim!, room: restored } });
                presence.greet(nextTransport);
                broadcastRoom(restored);
                // Only used if the drop swallowed the start of this match.
                const match = activeMatchRef.current;
                if ((restored.phase === "playing" || restored.phase === "finished") && match?.players.some((player) => player.id === returning)) {
                  nextTransport.send({ type: "ROUND_JOIN", protocol: PROTOCOL_VERSION, sessionId: restored.sessionId, matchId: match.matchId, payload: { seed: match.seed, players: match.players } });
                }
                return;
              }
              // The seat was given up meanwhile: join again below under the same id.
            }
            const issueToken = (id: string) => {
              const token = (returning && claim) || randomId("resume");
              seatTokens.set(token, id);
              return token;
            };
            if(seats && identity){
              const match=activeMatchRef.current;
              const restored=seats.recoverSeat(current,identity,departed);
              if(restored&&match&&match.players.some(p=>p.id===identity)){
                keepSeat(identity);
                guests.set(identity,nextTransport);
                nextTransport.send({type:"WELCOME",protocol:PROTOCOL_VERSION,sessionId:restored.sessionId,payload:{playerId:identity,resumeToken:issueToken(identity),room:restored}});
                presence.greet(nextTransport);
                broadcastRoom(restored);
                nextTransport.send({type:"ROUND_JOIN",protocol:PROTOCOL_VERSION,sessionId:restored.sessionId,matchId:match.matchId,payload:{seed:match.seed,players:match.players}});
                return;
              }
              if(current.members.some(m=>m.id===identity)){
                nextTransport.send({type:"ERROR",protocol:PROTOCOL_VERSION,sessionId:current.sessionId,payload:{code:"ROOM_FULL",message:"Chỗ này đang được sử dụng hoặc lượt chơi đã kết thúc."}});
                return;
              }
            }
            const queuing = current.phase === "playing" && gameModule?.supportsRoundQueue;
            if (!canSeat(policyNow(), gameId, current.members.length, !!queuing)) {
              nextTransport.send({ type: "ERROR", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: { code: "ROOM_FULL", message: "Chế độ đang hoàn thiện hoặc đã đủ số ghế được mở." } });
              return;
            }
            if (queuing ? (current.queue?.length ?? 0) >= current.maxPlayers : current.members.length >= current.maxPlayers || current.phase !== "waiting") {
              nextTransport.send({ type: "ERROR", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: { code: "ROOM_FULL", message: queuing ? "Hàng đợi đã đầy. Hãy thử lại sau." : "Phòng đã đủ người hoặc trận không nhận thêm người." } });
              return;
            }
            const taken = new Set(current.members.map((member) => member.seat));
            const seat = Array.from({ length: current.maxPlayers }, (_, index) => index).find((index) => !taken.has(index)) ?? current.members.length;
            const guest: RoomMember = { id: returning ?? identity ?? randomId("player"), name: cleanName(message.payload.name) || "Khách", seat, host: false, connected: true };
            const updated = queuing
              ? enqueueForNextRound(current, guest)
              : addMember(gameId === "mist-herd" ? { ...current, inLounge: true } : current, guest);
            guests.set(guest.id, nextTransport);
            nextTransport.send({ type: "WELCOME", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: { playerId: guest.id, resumeToken: issueToken(guest.id), room: updated } });
            presence.greet(nextTransport);
            broadcastRoom(updated);
          }
          if (message.type === "SET_APPEARANCE" && senderId && message.sessionId === current.sessionId) {
            const updated = setAppearance(current, senderId, message.payload.appearance, gameModule?.parseAppearance);
            if (updated !== current) broadcastRoom(updated);
          }
          if (message.type === "SET_CHARACTER" && senderId && message.sessionId === current.sessionId && isTankCharacter(message.payload.character)) {
            const updated = setCharacter(current, senderId, message.payload.character);
            broadcastRoom(updated);
            setGameStart((previous) => previous ? { ...previous, players: roomPlayers(updated.members) } : previous);
          }
        });
        const stopStatus = nextTransport.subscribeStatus((status) => {
          if (status !== "closed" && status !== "error") return;
          closed=true;
          const leftId = guestId();
          if (!leftId) return;
          guests.delete(leftId);
          if (!resumable) return release(leftId);
          // Keep the seat for a while; everyone else plays on meanwhile.
          keepSeat(leftId);
          setAway(leftId, true);
          graces.set(leftId, setTimeout(() => release(leftId), AWAY_GRACE_MS));
        });
        const stopLink = nextTransport.subscribeLink?.((up) => {
          const id = guestId();
          if (id && resumable) setAway(id, !up);
        });
        unsubscribeRef.current.push(stopMessages, stopStatus, () => stopLink?.());

      });
      unsubscribeRef.current.push(stopConnections);
      finishConnection(); setScreen("lobby");
      // The group waits in the shared room until this room exists.
      if (party) announcePartyRoom(gameId, code);
    } catch (cause) {
      if (signal.aborted) return;
      cleanup();
      setError(cause instanceof Error ? cause.message : "Không thể tạo phòng. Hãy thử lại.");
      setScreen("error");
    }
  };

  /** `party` joins the room the shared room's host just opened, under the name used there. */
  const beginJoin = async (quick?: ReturnType<typeof takeQuickJoin>, party?: { name: string; room: string }) => {
    let saved = "";
    try { saved = localStorage.getItem("kgt-player-name") ?? ""; } catch { /* Storage may be disabled. */ }
    const playerName =
      cleanName(party?.name ?? "") ||
      cleanName(quick?.name ?? "") ||
      cleanName(name) ||
      cleanName(saved) ||
      (quick || party ? "Khách " + createRoomCode() : "");
    const code = normalizeRoomCode(party?.room ?? roomCode);
    if (!playerName) { setError("Hãy nhập tên trước khi vào phòng."); return; }
    if (code.length !== 4) { setError("Mã phòng cần đủ 4 chữ số."); return; }
    if (party) { setName(playerName); setRoomCode(code); }
    else if (!quick) persistName(playerName);
    const signal = beginConnection();
    if (quick) {
      setName(playerName);
      guestPeerRef.current = quick.peer;
      transportRef.current = quick.transport;
    }
    try {
      const allowed = available(await refreshPolicy(), gameId);
      if (signal.aborted) return;
      if (!allowed.max) throw new Error("Game đang tạm khóa phòng online.");
      const { connectToPeer } = await import("@/core/network/peer-adapter");
      const proof=gameId==="lat-dat"?await (await import("@/games/lat-dat/client/return-seat")).seatProof(code):undefined;
      const { peer, transport: channel, directOnly: guestDirectOnly } = quick ?? await connectToPeer(hostPeerId(code), signal);
      if (signal.aborted) { channel.close(); peer.destroy(); return; }
      let seatToken: string | undefined;
      const storageKey = `kgt-seat-${gameId}-${code}`;
      let remembered: string | null = null;
      try { remembered = localStorage.getItem(storageKey); } catch { /* Storage may be disabled. */ }
      const hello = () => ({ type: "HELLO", protocol: PROTOCOL_VERSION, roomCode: code, payload: { name: playerName, gameId, ...(proof ? { resumeToken: proof } : {}), ...(seatToken ? { rejoin: seatToken } : remembered ? { remembered } : {}) } });
      const nextTransport = !resumes(gameId) ? channel : createResumableTransport(channel, {
        hello,
        dial: async (dialSignal) => {
          if (transportRef.current !== nextTransport) throw new Error("Đã hủy kết nối.");
          guestPeerRef.current?.destroy();
          const next = await connectToPeer(hostPeerId(code), dialSignal);
          if (dialSignal.aborted || transportRef.current !== nextTransport) { next.transport.close(); next.peer.destroy(); throw new Error("Đã hủy kết nối."); }
          guestPeerRef.current = next.peer;
          return next.transport;
        },
      });
      setDirectOnly(guestDirectOnly);
      guestPeerRef.current = peer; transportRef.current = nextTransport; setTransport(nextTransport);
      const stopMessages = nextTransport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (!message) return;
        if (message.type === "WELCOME") {
          finishConnection();
          // A host who is still away says so again right after this.
          setHostAway(false);
          const rejoined = !!seatToken;
          const previousId = ownPlayerIdRef.current;
          seatToken = message.payload.resumeToken;
          holdSeat(message.payload.resumeToken);
          try { localStorage.setItem(storageKey, message.payload.resumeToken); } catch { /* Storage may be disabled or full. */ }
          ownPlayerIdRef.current = message.payload.playerId;
          setPlayerId(message.payload.playerId);
          if (!rejoined) { setRoomBoth(message.payload.room); setScreen("lobby"); return; }
          // Back after a drop: a running match stays mounted if the seat is still ours.
          const back = message.payload.room;
          const seated = back.members.some((member) => member.id === message.payload.playerId);
          const replaced = back.sessionId !== roomRef.current?.sessionId || message.payload.playerId !== previousId;
          if (!activeMatchRef.current || !seated || replaced || (back.phase === "waiting" && back.inLounge)) {
            activeMatchRef.current = null;
            setGameStart(null);
            setLocalCharacterReady([]);
            setScreen("lobby");
          }
          setRoomBoth(preserveMatchSettings(roomRef.current, back, !!activeMatchRef.current));
        }
        // A server match carries on without its host; only the room itself closes.
        if (message.type === "LEAVE" && message.sessionId === roomRef.current?.sessionId && resumes(gameId) &&
            !(activeMatchRef.current && usesPairServer(gameId, activeMatchRef.current.players.length))) {
          cleanup(); setError("Chủ phòng đã đóng phòng."); setScreen("error");
        }
        if (message.type === "HOST_AWAY" && message.sessionId === roomRef.current?.sessionId) setHostAway(message.payload.away === true);
        if (message.type === "ROOM_STATE") {
          if (message.sessionId !== roomRef.current?.sessionId) return;
          if (message.payload.phase === "waiting" && message.payload.inLounge) {
            activeMatchRef.current = null;
            setGameStart(null);
            setLocalCharacterReady([]);
            setScreen("lobby");
          }
          setRoomBoth(preserveMatchSettings(roomRef.current, message.payload, !!activeMatchRef.current));
          if (message.payload.phase === "character-select") setGameStart((previous) => previous ? { ...previous, players: roomPlayers(message.payload.members) } : previous);
          if (message.payload.phase === "playing" && roomRef.current?.phase === "character-select") enterFromCharacterSelect(message.payload);
          if (message.payload.phase === "playing") setScreen((currentScreen) => currentScreen === "character" ? "game" : currentScreen);
        }
        if (message.type === "ROUND_JOIN") {
          const current = roomRef.current;
          const id = ownPlayerIdRef.current;
          if (!current || (current.phase !== "playing" && current.phase !== "finished") || message.sessionId !== current.sessionId || activeMatchRef.current) return;
          if (!canPlay(policyNow(), gameId, "online-" + message.payload.players.length)) return;
          if (!current.members.some(member => member.id === id && member.connected)) return;
          // The list is the running match's own; people may have come and gone since.
          if (!message.payload.players.some(player => player.id === id)) return;
          const next = { matchId: message.matchId, seed: message.payload.seed, players: message.payload.players };
          activeMatchRef.current = next; setGameStart(next); setScreen("game");
        }
        if (message.type === "START") {
          const current = roomRef.current;
          if (!current || message.sessionId !== current.sessionId || activeMatchRef.current?.matchId === message.matchId) return;
          const launchRoom = canStartRoom(current) ? current :
            gameModule?.supportsInPlaceRematch ? getRematchRoom(current) : null;
          if (!launchRoom || !canPlay(policyNow(), gameId, "online-" + launchRoom.members.length)) return;
          if (!launchRoom.members.some(({ id }) => id === ownPlayerIdRef.current)) return;
          setRoomBoth({ ...launchRoom, inLounge: true, phase: gameModule?.PreMatch ? "character-select" : "playing" });
          const next = { matchId: message.matchId, seed: message.payload.seed, players: roomPlayers(launchRoom.members) };
          activeMatchRef.current = next;
          setGameStart(next);
          setLocalCharacterReady([]);
          setScreen(gameModule?.PreMatch ? "character" : "game");
        }
        if (message.type === "ERROR") {
          if (message.payload.code === "KICKED") {
            try { localStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
          }
          cleanup(); setError(message.payload.message); setScreen(message.payload.code === "KICKED" ? "setup" : "error");
        }
      });
      unsubscribeRef.current.push(stopMessages);
      const stopStatus = nextTransport.subscribeStatus((status) => {
        if (status === "connected") nextTransport.send(hello());
        if (status === "error" || status === "closed") {
          setLinkDown(false);
          const inMatch = roomRef.current?.phase === "playing";
          // The fight socket owns selection and play after the lobby hands off.
          if (inMatch && activeMatchRef.current && (usesPairServer(gameId, activeMatchRef.current.players.length) ||
            (gameId === "bleach-vs-naruto" && usesFightServer()))) return;
          cleanup();
          setError(nextTransport.errorMessage ?? (inMatch
            ? "Đã mất kết nối với chủ phòng giữa trận. Kiểm tra mạng và mở lại phòng để chơi tiếp."
            : "Không kết nối được tới chủ phòng. Kiểm tra mã phòng và đảm bảo chủ phòng vẫn mở tab. Nếu mã đúng, hãy thử lại hoặc đổi mạng."));
          setScreen("error");
        }
      });
      const stopLink = nextTransport.subscribeLink?.((up) => setLinkDown(!up));
      if (signal.aborted) { stopStatus(); stopLink?.(); }
      else unsubscribeRef.current.push(stopStatus, () => stopLink?.());
    } catch (cause) {
      if (signal.aborted) return;
      cleanup(); setError(cause instanceof Error ? cause.message : "Không tìm thấy phòng hoặc kết nối đã hết hạn."); setScreen("error");
    }
  };

  // The roster may have shrunk while people were choosing characters.
  const enterFromCharacterSelect = (playing: RoomState) => {
    const match = activeMatchRef.current;
    if (!match) return;
    activeMatchRef.current = { ...match, players: roomPlayers(playing.members) };
    setGameStart(activeMatchRef.current);
  };

  const launchOnlineGame = (current: RoomState) => {
    const matchId = randomId("match");
    const seed = Math.floor(Math.random() * 1_000_000);
    const players = roomPlayers(current.members);
    // A game-owned lobby starts matches without the separate lounge step.
    setRoomBoth({ ...current, inLounge: true, phase: gameModule?.PreMatch ? "character-select" : "playing" });
    transportRef.current?.send({ type: "START", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, matchId, payload: { countdownMs: 1200, seed } });
    activeMatchRef.current = { matchId, seed, players };
    setGameStart(activeMatchRef.current); setLocalCharacterReady([]); setScreen(gameModule?.PreMatch ? "character" : "game");
  };

  const startOnlineGame = async () => {
    const latest = await refreshPolicy();
    const current = roomRef.current && withoutAway(roomRef.current);
    if (current && canStartRoom(current) && canPlay(latest, gameId, "online-" + current.members.length)) {
      // Guests build the player list from their own copy of the room, so it must match.
      if (current !== roomRef.current) transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: current });
      launchOnlineGame(current);
    }
  };

  const startNextRound = (restart?: () => Promise<boolean>) => rematchRequest.current.run(async () => {
    const match = activeMatchRef.current;
    const latest = await refreshPolicy();
    if (!match || activeMatchRef.current !== match) return false;
    // Server matches have fixed seats, so people waiting join at the next match.
    const fixedSeats = usesPairServer(gameId, match.players.length);
    // The server holds an absent player's seat itself; other games start without them.
    const current = roomRef.current && (fixedSeats ? roomRef.current : withoutAway(roomRef.current));
    let next = current && getRematchRoom(gameId === "mist-herd" || fixedSeats ? admitQueue(current).room : current);
    if (!next || !canPlay(latest, gameId, "online-" + next.members.length)) return false;
    if (gameModule?.freshRules) next = { ...next, rulesConfig: gameModule.freshRules(next.rulesConfig) };
    const sameSeats = next.members.length===match.players.length &&
      match.players.every(p=>next.members.some(m=>m.id===p.id && m.seat===p.seat));
    // A persistent session keeps its seats. A changed roster opens a new session below.
    if(restart && hasPersistentMatches(gameId) && sameSeats){
      const ok=await restart();
      if(!ok || activeMatchRef.current!==match) return false;
      const playing={...next,phase:"playing" as const};
      setRoomBoth(playing);
      transportRef.current?.send({type:"ROOM_STATE",protocol:PROTOCOL_VERSION,sessionId:playing.sessionId,payload:playing});
      return true;
    }
    if (next !== roomRef.current) {
      setRoomBoth(next);
      transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: next.sessionId, payload: next });
    }
    launchOnlineGame(next);
    return true;
  });

  const openLounge = () => {
    const current = roomRef.current;
    if (!current?.members.some(member => member.id === playerId && member.host && member.connected)) return;
    void enterRoomFullscreen().catch(() => { });
    const updated = returnToLounge(current);
    if (current.phase !== "waiting" && gameModule?.freshRules) updated.rulesConfig = gameModule.freshRules(updated.rulesConfig);
    activeMatchRef.current = null;
    setGameStart(null);
    setLocalCharacterReady([]);
    setRoomBoth(updated);
    setScreen("lobby");
    transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
  };

  const getRoundPlayers = useCallback((): Player[] => {
    const current = roomRef.current;
    const match = activeMatchRef.current;
    if (!current || !match) return [];
    const limits = available(policyNow(), current.gameId);
    const count = current.members.length;
    const proposed = admitQueue(current);
    const { room: updated, admitted } = proposed.admitted.length &&
      (!limits.online.includes(count) || !limits.online.includes(proposed.room.members.length) ||
        (usesPairServer(current.gameId, count) && proposed.room.members.length !== count))
      ? admitQueue(current, false)
      : proposed;
    // Nobody away is given a turn, unless the round could not be played without them.
    const here = updated.members.filter(member => !member.away);
    const players = roomPlayers(here.length > 1 ? here : updated.members);
    if (updated !== current) {
      setRoomBoth(updated);
      transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
    }
    for (const member of admitted) transportRef.current?.sendTo?.(member.id, { type: "ROUND_JOIN", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, matchId: match.matchId, payload: { seed: match.seed, players } });
    return players;
  }, [setRoomBoth]);

  const onMatchEnd = useCallback(() => {
    const current = roomRef.current;
    if (!current || current.phase !== "playing") return;
    const updated: RoomState = { ...current, phase: "finished" };
    setRoomBoth(updated);
    transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
  }, [setRoomBoth]);

  const getConnectedPlayers = useCallback((): Player[] =>
    [...(roomRef.current?.members ?? []), ...(roomRef.current?.gameId === "mist-herd" ? roomRef.current.queue ?? [] : [])]
      // Drawing skips absent seats immediately. Other games keep them until the vote.
      .filter(member => member.connected && !(member.away && (roomRef.current?.phase === "finished" || roomRef.current?.gameId === "ve-doan-tu"))).map(({ id, name, seat }) => ({ id, name, seat })), []);

  const exitToSetup = useCallback(() => {
    const room=roomRef.current;
    if(room?.gameId==="lat-dat" && !hostRef.current) transportRef.current?.send({type:"LEAVE",protocol:PROTOCOL_VERSION,sessionId:room.sessionId,payload:{}});
    if (room?.gameId === "lat-dat") void import("@/games/lat-dat/client/return-seat").then(m => m.forgetIdentity());
    cleanup(); setGameStart(null); setRoom(null); roomRef.current = null; setScreen("setup");
  }, [cleanup]);
  const exitPlay = () => {
    exitToSetup();
    if (gameId === "lat-dat") router.push("/games/lat-dat/");
  };
  const isHost = room?.members.find((member) => member.id === playerId)?.host ?? false;
  const ownMember = [...(room?.members ?? []), ...(room?.queue ?? [])].find((member) => member.id === playerId);
  const changeCharacter = (character: TankCharacter) => {
    if (!room || !ownMember || room.members.some((member) => member.id !== playerId && member.character === character)) return;
    if (ownMember.host) {
      const updated = setCharacter(room, playerId, character);
      setRoomBoth(updated);
      transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
    } else {
      setOptions((previous: unknown) => previous && typeof previous === "object" ? { ...previous, character } : previous);
      transportRef.current?.send({ type: "SET_CHARACTER", protocol: PROTOCOL_VERSION, sessionId: room.sessionId, payload: { character } });
    }
  };
  const peerKey = room?.members.filter(m => m.connected && !m.away && m.id !== playerId).map(m => m.id).join("|") ?? "";
  const pingPeers = useMemo(() => peerKey ? peerKey.split("|") : [], [peerKey]);
  // People waiting in the queue are in the conversation too.
  const voiceMembers = [...(room?.members ?? []), ...(room?.queue ?? [])].filter(m => m.connected);
  const voiceKey = voiceMembers.map(m => m.id).join("|");
  const voicePeers = useMemo(() => voiceKey ? voiceKey.split("|") : [], [voiceKey]);
  const voice = useVoice({ transport: intent === "local" ? null : transport, sessionId: room?.sessionId, playerId, host: isHost, peers: voicePeers });
  const voicePanel = room && transport && intent !== "local" ? (
    <VoicePanel view={voice.view} playerId={playerId} members={voiceMembers}
      onToggleMicrophone={voice.toggleMicrophone} onToggleMuted={voice.toggleMuted} />
  ) : null;
  const awayNames = [...(room?.members ?? []), ...(room?.queue ?? [])]
    .filter(m => m.connected && m.away && m.id !== playerId).map(m => m.name).join(", ");
  // A server match reports its own connections, so the room channel stays quiet there.
  const serverMatch = screen === "game" && !!gameStart && usesPairServer(gameId, gameStart.players.length);
  const connectionToast = room && intent !== "local" && !serverMatch ? (
    <ConnectionToast message={linkDown ? "Mất kết nối, đang nối lại…" : gameId === "ve-doan-tu" && screen === "game" ? "" : hostAway ? "Chủ phòng đang bận, đợi họ quay lại nhé…" : awayNames ? awayNames + " đang mất kết nối, chỗ vẫn được giữ" : ""} />
  ) : null;
  const ping = room && transport && intent !== "local" ? (
    <><NetworkPing transport={transport} sessionId={room.sessionId} matchId="room-ping"
      host={isHost} peers={pingPeers} compact={gameId !== "bleach-vs-naruto"} />{voicePanel}{connectionToast}</>
  ) : null;
  const inviteUrl = useMemo(() => typeof window === "undefined" || !room ? "" : `${window.location.origin}/play/?game=${room.gameId}&room=${room.code}`, [room]);
  const updateGamePlayers = (nextPlayers: Player[]) => {
    setGameStart((previous) => previous ? { ...previous, players: nextPlayers } : previous);
    const own = nextPlayers.find((player) => player.id === playerId);
    if (own?.character && isTankCharacter(own.character)) changeCharacter(own.character);
  };
  const confirmCharacter = (selectedPlayerId?: string) => {
    const id = selectedPlayerId ?? playerId;
    setLocalCharacterReady((previous) => {
      const next = previous.includes(id) ? previous : [...previous, id];
      if (gameStart && next.length >= gameStart.players.length) setScreen("game");
      return next;
    });
  };
  const startCharacterMatch = async () => {
    const latest = await refreshPolicy();
    const playing = roomRef.current && startFromCharacterSelect(withoutAway(roomRef.current));
    if (!playing || !canPlay(latest, gameId, "online-" + playing.members.length)) return;
    enterFromCharacterSelect(playing);
    setRoomBoth(playing);
    transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: playing.sessionId, payload: playing });
    setScreen("game");
  };

  const joinFromHome = useEffectEvent(() => {
    const quick = takeQuickJoin(gameId, initialRoom);
    if (quick) void beginJoin(quick);
  });
  useEffect(() => {
    if (!gameModule || !initialRoom || intent !== "join" || screen !== "setup") return;
    const timer = setTimeout(() => joinFromHome(), 0);
    return () => clearTimeout(timer);
  }, [gameModule, gameId, initialRoom, intent, screen]);
  // Coming from the shared room: the host opens the room and the guests join it, with no setup step.
  const enterFromParty = useEffectEvent(() => {
    const party = takePartyEntry(gameId);
    if (!party) return;
    if (party.role === "host") { setIntent("create"); void beginCreate({ name: party.name }); }
    else if (party.room) { setIntent("join"); void beginJoin(undefined, { name: party.name, room: party.room }); }
  });
  useEffect(() => {
    if (!gameModule || screen !== "setup") return;
    const timer = setTimeout(() => enterFromParty(), 0);
    return () => clearTimeout(timer);
  }, [gameModule, gameId, screen]);
  useEffect(() => {
    if (gameId === "lat-dat" && screen === "setup" && intent === "choose") {
      router.replace("/games/lat-dat/");
    }
  }, [gameId, intent, router, screen]);

  // A 3D lounge is part of the match, not of creating the room.
  useClassicSkin(gameId, screen === "game" || (screen === "lobby" && !!room?.inLounge && room.phase === "waiting" && !!gameModule?.Lounge));

  if (!game || !loadGame) {
    return <main className="play-page"><section className="connecting-state"><h1>Game này chưa chơi được.</h1><p><Link href="/">Về trang chủ</Link> để chọn game khác.</p></section></main>;
  }

  // Never flash the site's own setup page in front of a game that draws its own.
  if (game.ownScreens && !gameModule) return <main className="play-page" aria-busy="true" />;
  const checking = policyStatus(policy);
  if (checking && screen !== "game" && !gameModule?.Entry) return <main className="play-page"><section className="connecting-state">
    <h1>{checking}</h1><Link href="/">Về kho game</Link>
  </section></main>;
  const locked = intent === "local" ? !modes.local : intent === "choose" || gameModule?.Entry ? false : !roomOpen;
  const present = room && withoutAway(room);
  const seatsOpen = present && modes.online.includes(present.members.length);
  if (screen !== "game" && (locked || (screen === "character" && gameStart &&
    !canPlay(policy, gameId, intent === "local" ? localKey(localPlayers) : "online-" + gameStart.players.length)))) {
    return <main className="play-page"><section className="connecting-state">
      <h1>{lockedText}</h1><p>Chế độ này chưa mở. Bạn có thể chọn cách chơi khác.</p>
      <Link className="button secondary" href={`/games/${gameId}/`}>Quay lại {game.name}</Link>
      <Link href="/">Về kho game</Link>
    </section></main>;
  }

  if (screen === "game" && gameStart && gameModule) {
    const { Game } = gameModule;
    const playingKey = intent === "local" ? localKey(localPlayers) : "online-" + gameStart.players.length;
    return <><span hidden data-active-match />{ping}
      {/* A match on one device has no round trip to show, only its frame rate. */}
      {!ping && gameId !== "bleach-vs-naruto" && <StatusChip ms={null} />}
      {isHost && !gameModule.handlesLoungeAction && (
        <nav aria-label="Điều khiển phòng" style={{ position: "fixed", top: 12, right: 12, zIndex: 10000, display: "flex", gap: 8 }}>
          <button className="button secondary" onClick={openLounge}>Về sảnh · Cấu hình</button>
        </nav>
      )}
      {intent !== "local" && usesPairServer(gameId, gameStart.players.length) &&
        <PairStatus key={"pair-" + gameStart.matchId} match={gameStart.matchId} exit={exitToSetup} />}
      <ReportProblem key={"report-" + gameStart.matchId} game={gameId} mode={playingKey}
        match={gameStart.matchId} seat={gameStart.players.find(p => p.id === playerId)?.seat ?? 0} />
      {!modes.keys.includes(playingKey) && <aside role="status" style={{ position: "fixed", left: 8, bottom: 44, zIndex: 9999, background: "#202126", color: "white", padding: "6px 10px", borderRadius: 8, pointerEvents: "none", fontSize: 13 }}>
        {checking ?? "Tạm khóa trận mới"} · Bạn có thể chơi hết trận này
      </aside>}<Game key={gameModule.supportsInPlaceRematch ? gameStart.matchId : undefined} mode={intent === "local" ? "local" : isHost ? "host" : "guest"} players={gameStart.players} playerId={playerId} sessionId={room?.sessionId ?? "local"} matchId={gameStart.matchId} seed={gameStart.seed} transport={transport} options={options} rulesConfig={room ? room.rulesConfig : rulesConfig} onExit={exitPlay} onRulesChange={isHost && gameId === "tron-trong-tranh" ? (value) => {
        const current = roomRef.current;
        if (!current || current.phase !== "playing") return;
        const updated = { ...current, rulesConfig: value };
        setRoomBoth(updated);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
      } : undefined} getRoundPlayers={isHost && gameModule.supportsRoundQueue ? getRoundPlayers : undefined} getConnectedPlayers={isHost ? getConnectedPlayers : undefined} onMatchEnd={isHost ? onMatchEnd : undefined} onNextRound={isHost && gameModule.supportsInPlaceRematch ? startNextRound : undefined} onOpenLounge={isHost ? openLounge : undefined}
        awayPlayerIds={serverMatch ? undefined : room?.members.filter(m => m.away || !m.connected || (linkDown && m.id === playerId)).map(m => m.id)}
        connectedPlayerIds={room ? room.members.filter((member) => member.connected).map((member) => member.id) : undefined} /></>;
  }
  if (screen === "character" && gameStart && gameModule?.PreMatch) {
    const PreMatch = gameModule.PreMatch;
    const upcoming = isHost && room ? startFromCharacterSelect(withoutAway(room)) : null;
    return <><span hidden data-active-match />{ping}<PreMatch mode={intent === "local" ? "local" : isHost ? "host" : "guest"} players={gameStart.players} playerId={playerId} options={options} readyPlayerIds={localCharacterReady} onPlayersChange={updateGamePlayers} onReady={confirmCharacter} onStart={isHost ? startCharacterMatch : undefined} canStart={!!upcoming && modes.online.includes(upcoming.members.length)} onExit={exitToSetup} /></>;
  }
  const GameOptions = gameModule?.Options;
  const Lounge = gameModule?.Lounge;
  if (screen === "lobby" && room?.inLounge && room.phase === "waiting" && Lounge) {
    return <><span hidden data-active-match />{ping}<Lounge room={room} playerId={playerId} host={isHost} transport={transport}
      onExit={exitPlay}
      onChange={value => {
        const current = roomRef.current;
        if (!isHost || !current || current.phase !== "waiting") return;
        const updated = { ...current, rulesConfig: value, maxPlayers: Math.max(current.members.length, Math.min(modes.max, gameModule?.roomCapacity?.(value) ?? current.maxPlayers)) };
        persistRules(value); setRoomBoth(updated);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
      }}
      onStart={async () => {
        const current = roomRef.current;
        if (!isHost || !current || current.phase !== "waiting") return;
        const latest = await refreshPolicy();
        const live = roomRef.current;
        const present = live?.members.filter(m => m.connected && !m.away) ?? [];
        if (!live || live.phase !== "waiting" || !canPlay(latest, gameId, "online-" + present.length)) throw new Error("ROOM_NOT_READY");
        const updated = withoutAway({ ...live, members: live.members.filter(m => m.connected) });
        if (!canStartRoom(updated)) throw new Error("ROOM_NOT_READY");
        setRoomBoth(updated);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
        launchOnlineGame(updated);
      }} /></>;
  }
  const rulesSchema = gameModule?.rulesSchema;
  const RulesEditor = gameModule?.RulesEditor ?? RoomRulesEditor;
  const updateRoomRules = (value: unknown) => {
    const current = roomRef.current;
    if (!isHost || !current || current.phase !== "waiting") return;
    const updated = { ...current, minPlayers: Math.max(modes.online[0], gameModule?.roomMinimum?.(value) ?? 1), maxPlayers: Math.max(current.members.length, Math.min(modes.max, gameModule?.roomCapacity?.(value) ?? current.maxPlayers)), rulesConfig: value };
    persistRules(value);
    setRoomBoth(updated);
    transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: updated });
  };
  const Preparation = gameModule?.Preparation;
  const Entry = gameModule?.Entry;
  if (Entry && (screen === "setup" || screen === "error" || screen === "connecting")) {
    return <><span hidden data-active-match /><Entry
      name={name} onName={setName} remember={remember} onRemember={setRemember}
      code={roomCode} onCode={(value) => setRoomCode(normalizeRoomCode(value))} invited={!!initialRoom}
      connecting={screen === "connecting"} connectionFailed={screen === "error"} error={error} open={roomOpen} notice={checking ?? null}
      onCreate={() => { setIntent("create"); void beginCreate(); }}
      onJoin={() => { setIntent("join"); void beginJoin(); }} /></>;
  }
  const onAppearance = (appearance: unknown) => {
    const current = roomRef.current;
    if (!current || !gameModule?.parseAppearance) return;
    const envelope = { protocol: PROTOCOL_VERSION, sessionId: current.sessionId };
    if (isHost) {
      const updated = setAppearance(current, playerId, appearance, gameModule.parseAppearance);
      if (updated === current) return;
      setRoomBoth(updated);
      transportRef.current?.send({ ...envelope, type: "ROOM_STATE", payload: updated });
    } else {
      transportRef.current?.send({ ...envelope, type: "SET_APPEARANCE", payload: { appearance } });
    }
  };
  const solo = screen === "setup" && intent === "local";
  if (Preparation && (solo || (screen === "lobby" && (Entry ? !!room : room?.inLounge && room.phase === "waiting")))) {
    return <><span hidden data-active-match />{voicePanel}{connectionToast}<Preparation
      options={GameOptions && <GameOptions online={!solo} localPlayers={solo ? localPlayers : room!.members.length} value={options} onChange={setOptions}
        lobby={!solo && room ? { room, playerId, onAppearance } : undefined} />}
      rules={rulesSchema && <RulesEditor schema={rulesSchema} online={!solo} readOnly={!solo && !isHost}
        value={solo ? rulesConfig : room!.rulesConfig}
        onChange={solo ? value => { setRulesConfig(value); persistRules(value); } : updateRoomRules} />}
      room={solo ? null : room} playerId={playerId} inviteUrl={inviteUrl}
      onKick={!solo && isHost && room?.phase === "waiting" ? id => kickRef.current?.(id) : undefined}
      linkDown={linkDown}
      localName={name} onName={setName}
      canStart={solo ? modes.keys.includes(localKey(localPlayers)) : !!seatsOpen && canStartRoom(present!)}
      onStart={solo ? beginLocal : startOnlineGame}
      onExit={solo ? () => router.push(`/games/${gameId}/`) : exitPlay}
    /></>;
  }
  if (gameId === "lat-dat" && screen === "setup" && intent === "choose") return null;
  if (
    !Entry &&
    game.online !== false &&
    intent !== "local" &&
    (screen === "setup" || screen === "error" || screen === "connecting")
  ) {
    const canLocal = game.localPlayers.length > 0 && modes.local;
    const localLabel =
      game.localPlayers.length === 1 && game.localPlayers[0] === 1
        ? "Chuyển sang Chơi đơn trên máy này"
        : "Chuyển sang Chơi local cùng máy";
    return (
      <>
        <span hidden data-active-match />
        <ThemedRoomEntry
          gameId={game.id}
          playersHint={
            roomOpen
              ? `${playerCounts(modes.online.filter((n) => n <= (gameModule?.roomCapacity?.(rulesConfig) ?? game.maxPlayers)))} người`
              : lockedText
          }
          name={name}
          onName={setName}
          remember={remember}
          onRemember={setRemember}
          roomCode={roomCode}
          onRoomCode={(value) => setRoomCode(normalizeRoomCode(value))}
          invited={!!initialRoom || intent === "join"}
          connecting={screen === "connecting"}
          connectionFailed={screen === "error"}
          error={error}
          open={roomOpen}
          lockedText={lockedText}
          canCreate={!!gameModule}
          canLocal={canLocal}
          localLabel={localLabel}
          onCreate={() => {
            setIntent("create");
            void beginCreate();
          }}
          onJoin={() => {
            setIntent("join");
            void beginJoin();
          }}
          onLocal={() => {
            setIntent("local");
            setError("");
            setScreen("setup");
          }}
        />
      </>
    );
  }
  const optionsPanel = (online: boolean) => <>
    {GameOptions && <GameOptions online={online} localPlayers={localPlayers} value={options} onChange={setOptions} />}
    {rulesSchema && intent !== "join" && <RulesEditor online={online} schema={rulesSchema} value={rulesConfig} onChange={(value) => { setRulesConfig(value); persistRules(value); }} />}
  </>;

  return (
    <main className={`play-page ${screen === "lobby" ? loungeStyles.page : ""}`}>
      <header className="play-header">
        <Link href="/"><ArrowLeft size={20} /> Trang chủ</Link>
        <div><GameController size={21} weight="fill" /> {game.name}</div>
        <button onClick={exitPlay} aria-label="Đóng"><X size={20} /></button>
      </header>

      {screen === "connecting" && <section className="connecting-state"><div className="loading-maze" /><h1>Đang nối đường chơi...</h1><p>Quá trình thường chỉ mất vài giây.</p></section>}

      {(screen === "setup" || screen === "error") && (
        <section className="setup-layout">
          <div className="setup-panel">
            <header className="setup-heading"><h1>{game.online === false ? "Chơi đơn" : "Chọn cách vào trận"}</h1></header>
            {screen === "error" && <div className="error-box"><strong>Chưa kết nối được</strong><span>{error}</span></div>}
            <label className="field"><span>Tên của bạn</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} autoComplete="nickname" placeholder="Ví dụ: Minh" /></label>
            <label className="remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Ghi nhớ tên trên thiết bị này</span></label>

            {intent === "choose" && <div className="mode-grid"><button disabled={!roomOpen} onClick={() => setIntent("create")}><WifiHigh size={27} /><strong>Tạo phòng online</strong><span>{roomOpen ? playerCounts(modes.online) + " người" : lockedText}</span></button>{game.localPlayers.length > 0 && <button disabled={!modes.local} onClick={() => setIntent("local")}><Users size={27} /><strong>{game.localPlayers.length === 1 && game.localPlayers[0] === 1 ? "Chơi đơn" : "Chơi local"}</strong><span>{!modes.local ? lockedText : game.localPlayers.length === 1 && game.localPlayers[0] === 1 ? "Luyện tập trên máy của bạn" : "Nhiều người dùng chung một máy"}</span></button>}</div>}
            {intent === "choose" && <form className="join-room-form" onSubmit={(event) => { event.preventDefault(); setIntent("join"); void beginJoin(); }}><label className="field"><span>Đã có ID phòng?</span><input className="room-input" disabled={!roomOpen} aria-label="ID phòng 4 số" value={roomCode} onChange={(event) => setRoomCode(normalizeRoomCode(event.target.value))} maxLength={4} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="Nhập ID 4 số, ví dụ 0427" required /></label><button className="button primary full" disabled={!gameModule || !roomOpen} type="submit">Vào phòng</button></form>}
            {intent === "local" && <><div className="mode-summary"><Users size={25} /><div><strong>{localPlayers === 1 ? "Một mình, theo nhịp của bạn" : "Chơi local"}</strong><span>{localPlayers === 1 ? "Chọn chế độ rồi bắt đầu chơi." : "Mọi người dùng chung một máy"}</span></div></div>{game.localPlayers.length > 1 && <div className="local-player-options" role="group" aria-label="Số người chơi">{game.localPlayers.map((count) => <button key={count} disabled={!modes.keys.includes(localKey(count))} className="button secondary" aria-pressed={localPlayers === count} onClick={() => setLocalPlayers(count)}>{count} người chơi</button>)}</div>}{optionsPanel(false)}<button className="button primary full" disabled={!gameModule || !modes.keys.includes(localKey(localPlayers))} onClick={beginLocal}>{localPlayers === 1 ? "Vào chơi" : "Bắt đầu trận local"}</button></>}
            {intent === "create" && <><div className="mode-summary"><WifiHigh size={25} /><div><strong>Tạo phòng online</strong><span>Mở cho {playerCounts(modes.online.filter(n => n <= (gameModule?.roomCapacity?.(rulesConfig) ?? game.maxPlayers)))} người, kết nối trực tiếp qua WebRTC.</span></div></div><button className="button primary full" disabled={!gameModule} onClick={() => void beginCreate()}>Tạo phòng mới</button><button className="text-button" onClick={() => setIntent("join")}>Tôi đã có mã phòng</button></>}
            {intent === "join" && <><label className="field"><span>Mã phòng</span><input className="room-input" value={roomCode} onChange={(event) => setRoomCode(normalizeRoomCode(event.target.value))} maxLength={4} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="0427" /></label><button className="button primary full" disabled={!gameModule} onClick={() => void beginJoin()}>{screen==="error"&&gameId==="lat-dat"?"Kết nối lại":"Vào phòng"}</button></>}
            {intent !== "choose" && game.online !== false && (
              <button
                className="text-button"
                onClick={() => {
                  if (gameId === "lat-dat") {
                    router.push("/games/lat-dat/");
                    return;
                  }
                  setIntent("choose");
                  setError("");
                  setScreen("setup");
                }}
              >
                Chọn cách khác
              </button>
            )}
            {error && screen === "setup" && <p className="inline-error">{error}</p>}
          </div>
        </section>
      )}

      {screen === "lobby" && room && (
        <section className="lobby-layout">
          {ping}
          <div className="room-card">
            {gameId !== "bleach-vs-naruto" && <AnimalPeek name={room.members[0]?.name ?? "Mèo"} size={76} className="room-peek" />}
            {room.inLounge && GameOptions && ownMember && <GameOptions online localPlayers={room.members.length} value={options && typeof options === "object" ? { ...options, takenCharacters: room.members.map((member) => member.character).filter(isTankCharacter) } : options} onChange={(next) => {
              setOptions(next);
              if (gameId === "tank-maze" && next && typeof next === "object" && "character" in next && isTankCharacter(next.character)) changeCharacter(next.character);
            }} />}
            {room.inLounge && rulesSchema && <RulesEditor online occupied={room.members.length} schema={rulesSchema} value={room.rulesConfig} readOnly={!isHost || room.phase !== "waiting"} onChange={updateRoomRules} />}
            {!room.inLounge && gameId !== "bleach-vs-naruto" && <h1 className="room-title">{game.name}</h1>}
            <div className="room-code-block"><span>Mã phòng</span><strong>{room.code}</strong><button onClick={async () => { await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }}>{copied ? <Check size={20} /> : <Copy size={20} />} {copied ? "Đã chép" : "Chép link"}</button></div>
            <div className="member-list">
              {Array.from({ length: Math.min(room.maxPlayers, room.members.length + 1) }, (_, index) => {
                const member = room.members[index];
                return member ? <div className="member" key={member.id}>{gameId === "bleach-vs-naruto"
                  ? <span className="avatar" style={{ background: SEAT_COLORS[member.seat], color: "#fff" }}>{member.name.charAt(0).toUpperCase()}</span>
                  : <span className="avatar" style={{ borderColor: SEAT_COLORS[member.seat] }}><AnimalAvatar name={member.name} size={36} /></span>}<div><strong>{member.name}{member.host ? " (Chủ phòng)" : ""}</strong><span>{!member.connected ? "Đã ngắt kết nối" : member.away ? "Đang nối lại" : room.phase === "playing" ? "Đang trong trận" : "Đã vào phòng"}</span></div><b className={member.connected ? "connected" : ""}>{member.connected ? <Check size={18} /> : "..."}</b></div> : <div className="member empty" key={index}><span className="avatar"><Users size={19} /></span><div><strong>Đang chờ người chơi</strong><span>Gửi mã hoặc link mời</span></div></div>;
              })}
            </div>
            <RoundQueueList members={room.queue ?? []} playerId={playerId} next={usesPairServer(gameId, room.members.length) ? "trận" : "vòng"} />
            {!room.inLounge && (isHost ? <button className="button primary full" onClick={openLounge}>Vô game luôn anh em</button> : <p>Chờ chủ phòng đưa cả nhóm vào game.</p>)}
            {room.queue?.some(member => member.id === playerId) ? <p role="status">Trận đang diễn ra. Bạn đã vào hàng đợi và sẽ tự vào chơi khi có chỗ.</p>
              : room.inLounge && !isHost && room.phase === "waiting" && <p role="status">Chờ chủ phòng bắt đầu trận.</p>}
            {room.phase !== "waiting" && <button className="button secondary full" onClick={exitToSetup}>Rời phòng</button>}
            {room.inLounge && isHost && gameId === "tron-trong-tranh" && <button className="button full host-start" disabled={room.members.filter(member => member.connected && !member.away).length < room.minPlayers || !seatsOpen} onClick={openLounge}>Vào sảnh game</button>}
            {room.inLounge && isHost && gameId !== "tron-trong-tranh" && <button className="button full host-start" disabled={!canStartRoom(present!) || !seatsOpen} onClick={startOnlineGame}>Bắt đầu trận</button>}
            {room.phase === "waiting" && room.members.length < room.minPlayers && <p role="status">Cần ít nhất {room.minPlayers} người để bắt đầu.</p>}
            {!seatsOpen && <p role="status">Số người được mở: {playerCounts(modes.online)}.</p>}<p className="room-note"><LinkSimple size={16} /> {directOnly ? "Chỉ hỗ trợ kết nối trực tiếp trên bản thử này." : "Phòng ưu tiên P2P trực tiếp, dùng TURN khi cần."} Không chia sẻ mã ra ngoài nhóm.</p>
            <div className={loungeStyles.actions}>{room.phase === "waiting" && <button className="button secondary" onClick={exitToSetup}>Rời phòng</button>}</div>
          </div>
        </section>
      )}
    </main>
  );
}
