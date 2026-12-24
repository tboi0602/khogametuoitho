"use client";

import { usePolicy, refreshPolicy, policyNow, policyStatus } from "@/core/release/client";
import { available, canPlay, canSeat, localKey, lockedText } from "@/core/release/policy";
import Link from "next/link";
import { playUrl, readPlayIntent } from "@/core/room/play-url";
import ReportProblem from "@/components/ReportProblem";
import RoomRulesEditor from "@/components/RoomRulesEditor";
import { returnToLounge, setAppearance } from "@/core/room/room";
import { preserveMatchSettings } from "@/core/room/preserve-match-settings";
import { createRematchRequest } from "@/core/room/rematch-request";
import { hasPersistentMatches } from "@/core/network/persistent-games";
import { enterRoomFullscreen, useRoomBrowser } from "@/core/room/use-room-browser";
import { leaveRoomFullscreen } from "@/core/room/room-fullscreen";
import loungeStyles from "./lounge.module.css";
import { sessionLifetime } from "@/core/room/session-lifetime";
import { RoundQueueList } from "@/components/RoundQueueList";
import { useSearchParams } from "next/navigation";
import { PairStatus } from "@/components/PairStatus";
import { fightServerPreview } from "@/core/network/match-transport";
import { usesPairServer } from "@/core/network/pair-runtime";
import { NetworkPing } from "@/components/NetworkPing";
import { VoicePanel } from "@/components/VoicePanel";
import { useVoice } from "@/core/voice/use-voice";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Peer } from "peerjs";
import { ArrowLeft, Check, Copy, GameController, LinkSimple, Users, WifiHigh, X } from "@phosphor-icons/react";
import type { Player } from "@/core/game/contracts";
import type { PeerHost } from "@/core/network/peer-adapter";
import { monitorPerformance } from "@/core/game/performance-monitor";
import type { Transport } from "@/core/network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import type { GameClientModule } from "@/core/game/client";
import { getGame } from "@/games/catalog";
import { gameLoaders } from "@/games/loaders.client";
import { SEAT_COLORS, addMember, canStartRoom, createRoomCode, getRematchRoom, hostPeerId, normalizeRoomCode, randomId, roomPlayers, setCharacter, setReady, type RoomMember, type RoomState } from "@/core/room/room";
import { admitReadyQueue, disconnectRoomMember, enqueueForNextRound } from "@/core/room/round-queue";
import { isTankCharacter, type TankCharacter } from "@/games/tank-maze/client/rendering/characters/tank/characters";

type Screen = "setup" | "connecting" | "lobby" | "character" | "game" | "error";
type GameStart = { matchId: string; seed: number; players: Player[] };

function cleanName(value: string) {
  return value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export default function PlayClient() {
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
  const initialMode = game?.online === false ? "local" : readPlayIntent(new URLSearchParams(searchParams.toString()));
  const [screen, setScreen] = useState<Screen>("setup");
  const [intent, setIntent] = useState<"choose" | "local" | "create" | "join">(initialMode);
  const [name, setName] = useState("");
  const [remember, setRemember] = useState(false);
  const [localPlayers, setLocalPlayers] = useState(game?.localPlayers[0] ?? 2);
  const guestsRef = useRef(new Map<string, Transport>());
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [room, setRoom] = useState<RoomState | null>(null);
  useRoomBrowser(!!room?.inLounge);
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
    setRoom(next);
  }, []);

  const cleanup = useCallback(() => {
    connectionAttemptRef.current?.abort();
    connectionAttemptRef.current = null;
    if (connectionTimerRef.current) clearTimeout(connectionTimerRef.current);
    connectionTimerRef.current = null;
    unsubscribeRef.current.forEach((unsubscribe) => unsubscribe());
    unsubscribeRef.current = [];
    transportRef.current?.close();
    transportRef.current = null;
    hostRef.current?.close();
    hostRef.current = null;
    guestPeerRef.current?.destroy();
    guestPeerRef.current = null;
    guestsRef.current.clear();
    activeMatchRef.current = null;
    ownPlayerIdRef.current = "";
    roomRef.current = null;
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
      setIntent(game?.online === false ? "local" : readPlayIntent(params));
      setScreen("setup");
      replacingHistory.current = true;
      window.history.replaceState(window.history.state, "", playUrl(gameId, readPlayIntent(params), "setup", params.get("room") ?? undefined));
    };
    window.addEventListener("popstate", onPopState);
    const onPageHide = () => {
      transportRef.current?.close();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [cleanup, gameId, game?.online]);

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
      setRulesConfig(savedRules ?? loaded.defaultRulesConfig ?? null);
    });
    return () => { alive = false; };
  }, [gameId, loadGame]);

  const persistRules = (value: unknown) => {
    if (typeof window === "undefined" || value == null) return;
    try { localStorage.setItem(`kgt-room-rules:${gameId}:v1`, JSON.stringify(gameModule?.freshRules?.(value) ?? value)); } catch { /* Storage may be disabled or full. */ }
  };

  const beginConnection = () => {
    cleanup();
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

  const beginCreate = async () => {
    if (!game) return;
    const allowed = available(await refreshPolicy(), gameId);
    if (!allowed.max) return;
    const playerName = cleanName(name);
    if (!playerName) { setError("Hãy nhập tên trước khi tạo phòng."); return; }
    persistName(playerName);
    const signal = beginConnection();
    try {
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
        code, sessionId: randomId("session"), gameId, phase: "waiting", minPlayers: allowed.online[0], maxPlayers: Math.min(allowed.max, gameModule?.roomCapacity?.(rulesConfig) ?? game.maxPlayers),
        members: [{ id: hostId, name: playerName, seat: 0, ready: false, host: true, connected: true }],
        rulesConfig,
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
      const broadcastRoom = (updated: RoomState) => { setRoomBoth(updated); hub.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated }); };

      const stopConnections = host.onConnection((nextTransport) => {
        const guestId = () => [...guests].find(([, item]) => item === nextTransport)?.[0];
        let closed=false;
        const stopMessages = nextTransport.subscribe(async (raw) => {
          const message = parseProtocolMessage(raw);
          const identity=seats && message?.type==="HELLO" ? await seats.seatId(code,message.payload.resumeToken) : null;
          if(closed||signal.aborted)return;
          const current = roomRef.current;
          if (!message || !current) return;
          const senderId = guestId();
          if (senderId && raw && typeof raw === "object") hubListeners.forEach((listener) => listener({ ...raw, senderId }));
          if(message.type==="LEAVE" && message.sessionId===current.sessionId && senderId && seats?.cloudSession(current)) {
            departed.add(senderId);
          }
          if (message.type === "HELLO") {
            if (senderId) return;
            if (message.payload.gameId !== current.gameId) return;
            if(seats && identity){
              const match=activeMatchRef.current;
              const restored=seats.recoverSeat(current,identity,departed);
              if(restored&&match&&match.players.some(p=>p.id===identity)){
                guests.set(identity,nextTransport);
                nextTransport.send({type:"WELCOME",protocol:PROTOCOL_VERSION,sessionId:restored.sessionId,payload:{playerId:identity,resumeToken:randomId("resume"),room:restored}});
                broadcastRoom(restored);
                nextTransport.send({type:"ROUND_JOIN",protocol:PROTOCOL_VERSION,sessionId:restored.sessionId,matchId:match.matchId,payload:{seed:match.seed,players:match.players}});
                return;
              }
              if(current.members.some(m=>m.id===identity)){
                nextTransport.send({type:"ERROR",protocol:PROTOCOL_VERSION,sessionId:current.sessionId,payload:{code:"ROOM_FULL",message:"Chỗ này đang được sử dụng hoặc lượt chơi đã kết thúc."}});
                return;
              }
            }
            const queuing = current.phase === "playing" && gameModule?.supportsRoundQueue && !usesPairServer(gameId, current.members.length);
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
            const guest: RoomMember = { id: identity ?? randomId("player"), name: cleanName(message.payload.name) || "Khách", seat, ready: false, host: false, connected: true };
            const updated = queuing
              ? enqueueForNextRound(current, guest, gameId === "mist-herd")
              : addMember(gameId === "mist-herd" ? { ...current, inLounge: true } : current, guest);
            guests.set(guest.id, nextTransport);
            nextTransport.send({ type: "WELCOME", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: { playerId: guest.id, resumeToken: randomId("resume"), room: updated } });
            broadcastRoom(updated);
          }
          if (message.type === "SET_APPEARANCE" && senderId && message.sessionId === current.sessionId) {
            const updated = setAppearance(current, senderId, message.payload.appearance, gameModule?.parseAppearance);
            if (updated !== current) broadcastRoom(updated);
          }
          if (message.type === "SET_READY" && senderId && message.sessionId === current.sessionId) {
            if (gameId === "mist-herd" && current.phase === "playing") return;
            const updated = setReady(current, senderId, message.payload.ready);
            if (updated.phase === "character-select" && canPlay(policyNow(), gameId, "online-" + updated.members.length) && updated.members.every((member) => member.ready)) {
              const playing = { ...updated, phase: "playing" as const };
              broadcastRoom(playing);
              setScreen("game");
            } else broadcastRoom(updated);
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
          const current = roomRef.current;
          // The round boundary releases disconnected seats without resetting play.
          if (!current) return;
          const updated = disconnectRoomMember(current, leftId);
          if (
            gameId === "mist-herd" &&
            updated.phase === "playing" &&
            updated.members.filter((member) => member.connected).length <= 1
          ) {
            const back = returnToLounge(updated);
            activeMatchRef.current = null;
            setGameStart(null);
            setLocalCharacterReady([]);
            setScreen("lobby");
            broadcastRoom(back);
          } else {
            broadcastRoom(updated);
          }
        });
        unsubscribeRef.current.push(stopMessages, stopStatus, () => nextTransport.close());
      });
      unsubscribeRef.current.push(stopConnections);
      finishConnection(); setScreen("lobby");
    } catch (cause) {
      if (signal.aborted) return;
      cleanup();
      setError(cause instanceof Error ? cause.message : "Không thể tạo phòng. Hãy thử lại.");
      setScreen("error");
    }
  };

  const beginJoin = async () => {
    if (!available(await refreshPolicy(), gameId).max) return;
    const playerName = cleanName(name);
    const code = normalizeRoomCode(roomCode);
    if (!playerName) { setError("Hãy nhập tên trước khi vào phòng."); return; }
    if (code.length !== 4) { setError("Mã phòng cần đủ 4 chữ số."); return; }
    persistName(playerName);
    const signal = beginConnection();
    try {
      const { connectToPeer } = await import("@/core/network/peer-adapter");
      const proof=gameId==="lat-dat"?await (await import("@/games/lat-dat/client/return-seat")).seatProof(code):undefined;
      const { peer, transport: nextTransport, directOnly: guestDirectOnly } = await connectToPeer(hostPeerId(code), signal);
      if (signal.aborted) { nextTransport.close(); peer.destroy(); return; }
      setDirectOnly(guestDirectOnly);
      guestPeerRef.current = peer; transportRef.current = nextTransport; setTransport(nextTransport);
      const stopMessages = nextTransport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (!message) return;
        if (message.type === "WELCOME") {
          finishConnection();
          sessionStorage.setItem(`kgt-resume-${code}`, message.payload.resumeToken);
          ownPlayerIdRef.current = message.payload.playerId;
          setPlayerId(message.payload.playerId); setRoomBoth(message.payload.room); setScreen("lobby");
        }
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
          if (message.payload.phase === "playing") setScreen((currentScreen) => currentScreen === "character" ? "game" : currentScreen);
        }
        if (message.type === "ROUND_JOIN") {
          const current = roomRef.current;
          const id = ownPlayerIdRef.current;
          if (!current || current.phase !== "playing" || message.sessionId !== current.sessionId || activeMatchRef.current) return;
          if (!canPlay(policyNow(), gameId, "online-" + current.members.length)) return;
          if (!current.members.some(member => member.id === id && member.connected && member.ready)) return;
          if (message.payload.players.length !== current.members.length || !message.payload.players.every(player => current.members.some(member => member.id === player.id && member.seat === player.seat))) return;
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
          setRoomBoth({ ...launchRoom, phase: gameModule?.PreMatch ? "character-select" : "playing", members: launchRoom.members.map((member) => ({ ...member, ready: false })) });
          const next = { matchId: message.matchId, seed: message.payload.seed, players: roomPlayers(launchRoom.members) };
          activeMatchRef.current = next;
          setGameStart(next);
          setLocalCharacterReady([]);
          setScreen(gameModule?.PreMatch ? "character" : "game");
        }
        if (message.type === "ERROR") { cleanup(); setError(message.payload.message); setScreen("error"); }
      });
      unsubscribeRef.current.push(stopMessages);
      const stopStatus = nextTransport.subscribeStatus((status) => {
        if (status === "connected") nextTransport.send({ type: "HELLO", protocol: PROTOCOL_VERSION, roomCode: code, payload: { name: playerName, gameId, ...(proof?{resumeToken:proof}:{}) } });
        if (status === "error" || status === "closed") {
          const inMatch = roomRef.current?.phase === "playing";
          // The fight socket owns selection and play after the lobby hands off.
          if (inMatch && activeMatchRef.current && (usesPairServer(gameId, activeMatchRef.current.players.length) ||
            (gameId === "bleach-vs-naruto" && fightServerPreview))) return;
          if(inMatch&&gameId==="lat-dat"&&((roomRef.current?.rulesConfig as {map?:string})?.map??"cloud")==="cloud"){
            void import("@/games/lat-dat/client/cloud-recovery").then(m=>m.interrupted());
          }
          cleanup();
          setError(nextTransport.errorMessage ?? (inMatch
            ? "Đã mất kết nối với chủ phòng giữa trận. Kiểm tra mạng và mở lại phòng để chơi tiếp."
            : "Không kết nối được tới chủ phòng. Kiểm tra mã phòng và đảm bảo chủ phòng vẫn mở tab. Nếu mã đúng, hãy thử lại hoặc đổi mạng."));
          setScreen("error");
        }
      });
      if (signal.aborted) stopStatus();
      else unsubscribeRef.current.push(stopStatus);
    } catch (cause) {
      if (signal.aborted) return;
      cleanup(); setError(cause instanceof Error ? cause.message : "Không tìm thấy phòng hoặc kết nối đã hết hạn."); setScreen("error");
    }
  };

  const toggleReady = () => {
    const current = roomRef.current;
    if (!current) return;
    const member = [...current.members, ...(current.queue ?? [])].find((item) => item.id === playerId);
    if (!member) return;
    const ready = !member.ready;
    if (member.host) {
      const updated = setReady(current, playerId, ready); setRoomBoth(updated);
      transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
    } else transportRef.current?.send({ type: "SET_READY", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: { ready } });
  };

  const launchOnlineGame = (current: RoomState) => {
    const matchId = randomId("match");
    const seed = Math.floor(Math.random() * 1_000_000);
    const players = roomPlayers(current.members);
    setRoomBoth({ ...current, phase: gameModule?.PreMatch ? "character-select" : "playing", members: current.members.map((member) => ({ ...member, ready: false })) });
    transportRef.current?.send({ type: "START", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, matchId, payload: { countdownMs: 1200, seed } });
    activeMatchRef.current = { matchId, seed, players };
    setGameStart(activeMatchRef.current); setLocalCharacterReady([]); setScreen(gameModule?.PreMatch ? "character" : "game");
  };

  const startOnlineGame = async () => {
    const latest = await refreshPolicy();
    const current = roomRef.current;
    if (current && canStartRoom(current) && canPlay(latest, gameId, "online-" + current.members.length)) launchOnlineGame(current);
  };

  const startNextRound = (restart?: () => Promise<boolean>) => rematchRequest.current.run(async () => {
    const match = activeMatchRef.current;
    const latest = await refreshPolicy();
    if (!match || activeMatchRef.current !== match) return false;
    const current = roomRef.current;
    let next = current && getRematchRoom(gameId === "mist-herd" ? admitReadyQueue(current).room : current);
    if (!next || !canPlay(latest, gameId, "online-" + next.members.length)) return false;
    if (gameModule?.freshRules) next = { ...next, rulesConfig: gameModule.freshRules(next.rulesConfig) };
    if(restart && hasPersistentMatches(gameId)){
      // A persistent session keeps its seats. Changing the roster requires the lounge.
      if(next.members.length!==match.players.length ||
        !match.players.every(p=>next.members.some(m=>m.id===p.id && m.seat===p.seat))) return false;
      const ok=await restart();
      if(!ok || activeMatchRef.current!==match) return false;
      const playing={...next,phase:"playing" as const};
      setRoomBoth(playing);
      transportRef.current?.send({type:"ROOM_STATE",protocol:PROTOCOL_VERSION,sessionId:playing.sessionId,payload:playing});
      return true;
    }
    if (next !== current) {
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
    const proposed = admitReadyQueue(current);
    const { room: updated, admitted } = proposed.admitted.length &&
      (!limits.online.includes(count) || !limits.online.includes(proposed.room.members.length) ||
        (usesPairServer(current.gameId, count) && proposed.room.members.length !== count))
      ? admitReadyQueue({ ...current, queue: current.queue?.map(m => ({ ...m, ready: false })) })
      : proposed;
    const players = roomPlayers(updated.members);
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
    [...(roomRef.current?.members ?? []), ...(roomRef.current?.gameId === "mist-herd" ? roomRef.current.queue?.filter(member => member.ready) ?? [] : [])]
      .filter(member => member.connected).map(({ id, name, seat }) => ({ id, name, seat })), []);

  const exitToSetup = useCallback(() => {
    const room=roomRef.current;
    if(room?.gameId==="lat-dat" && room.phase==="playing" && ((room.rulesConfig as {map?:string})?.map??"cloud")==="cloud"){
      transportRef.current?.send({type:"LEAVE",protocol:PROTOCOL_VERSION,sessionId:room.sessionId,payload:{}});
      void import("@/games/lat-dat/client/return-seat").then(m=>m.forgetIdentity());
      void import("@/games/lat-dat/client/cloud-recovery").then(m=>m.clearInterruption());
    }
    cleanup(); setGameStart(null); setRoom(null); roomRef.current = null; setScreen("setup");
  }, [cleanup]);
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
  const peerKey = room?.members.filter(m => m.connected && m.id !== playerId).map(m => m.id).join("|") ?? "";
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
  const ping = room && transport && intent !== "local" ? (
    <><NetworkPing transport={transport} sessionId={room.sessionId} matchId="room-ping"
      host={isHost} peers={pingPeers} />{voicePanel}</>
  ) : null;
  const inviteUrl = useMemo(() => typeof window === "undefined" || !room ? "" : `${window.location.origin}/play/?game=${room.gameId}&room=${room.code}`, [room]);
  const updateGamePlayers = (nextPlayers: Player[]) => {
    setGameStart((previous) => previous ? { ...previous, players: nextPlayers } : previous);
    const own = nextPlayers.find((player) => player.id === playerId);
    if (own?.character && isTankCharacter(own.character)) changeCharacter(own.character);
  };
  const confirmCharacter = (selectedPlayerId?: string) => {
    const id = selectedPlayerId ?? playerId;
    if (intent === "local") {
      setLocalCharacterReady((previous) => {
        const next = previous.includes(id) ? previous : [...previous, id];
        if (gameStart && next.length >= gameStart.players.length) setScreen("game");
        return next;
      });
      return;
    }
    if (isHost) {
      const current = roomRef.current;
      if (!current) return;
      const updated = setReady(current, id, true);
      if (updated.members.every((member) => member.ready)) {
        const playing = { ...updated, phase: "playing" as const };
        setRoomBoth(playing);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: playing.sessionId, payload: playing });
        setScreen("game");
      } else {
        setRoomBoth(updated);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
      }
    } else if (room) {
      transportRef.current?.send({ type: "SET_READY", protocol: PROTOCOL_VERSION, sessionId: room.sessionId, payload: { ready: true } });
    }
  };

  if (!game || !loadGame) {
    return <main className="play-page"><section className="connecting-state"><h1>Game này chưa chơi được.</h1><p><Link href="/">Về trang chủ</Link> để chọn game khác.</p></section></main>;
  }

  const checking = policyStatus(policy);
  if (checking && screen !== "game") return <main className="play-page"><section className="connecting-state">
    <h1>{checking}</h1><Link href="/">Về kho game</Link>
  </section></main>;
  const locked = intent === "local" ? !modes.local : intent === "choose" ? false : !roomOpen;
  const seatsOpen = room && modes.online.includes(room.members.length);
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
      </aside>}<Game key={gameModule.supportsInPlaceRematch ? gameStart.matchId : undefined} mode={intent === "local" ? "local" : isHost ? "host" : "guest"} players={gameStart.players} playerId={playerId} sessionId={room?.sessionId ?? "local"} matchId={gameStart.matchId} seed={gameStart.seed} transport={transport} options={options} rulesConfig={room ? room.rulesConfig : rulesConfig} onExit={exitToSetup} onRulesChange={isHost && gameId === "tron-trong-tranh" ? (value) => {
        const current = roomRef.current;
        if (!current || current.phase !== "playing") return;
        const updated = { ...current, rulesConfig: value };
        setRoomBoth(updated);
        transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
      } : undefined} getRoundPlayers={isHost && gameModule.supportsRoundQueue ? getRoundPlayers : undefined} getConnectedPlayers={isHost ? getConnectedPlayers : undefined} onMatchEnd={isHost ? onMatchEnd : undefined} onNextRound={isHost && gameModule.supportsInPlaceRematch ? startNextRound : undefined} onOpenLounge={isHost ? openLounge : undefined} connectedPlayerIds={room ? room.members.filter((member) => member.connected).map((member) => member.id) : undefined} /></>;
  }
  if (screen === "character" && gameStart && gameModule?.PreMatch) {
    const PreMatch = gameModule.PreMatch;
    return <><span hidden data-active-match />{ping}<PreMatch mode={intent === "local" ? "local" : isHost ? "host" : "guest"} players={gameStart.players} playerId={playerId} options={options} readyPlayerIds={intent === "local" ? localCharacterReady : (room?.members.filter((member) => member.ready).map((member) => member.id) ?? [])} onPlayersChange={updateGamePlayers} onReady={confirmCharacter} onExit={exitToSetup} /></>;
  }
  const GameOptions = gameModule?.Options;
  const Lounge = gameModule?.Lounge;
  if (screen === "lobby" && room?.inLounge && room.phase === "waiting" && Lounge) {
    return <><span hidden data-active-match />{ping}<Lounge room={room} playerId={playerId} host={isHost} transport={transport}
      onExit={exitToSetup}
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
        if (!live || live.phase !== "waiting" || !canPlay(latest, gameId, "online-" + live.members.filter(m => m.connected).length)) throw new Error("ROOM_NOT_READY");
        const updated = { ...live, members: live.members.filter(m => m.connected).map(m => ({ ...m, ready: true })) };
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
    const updated = { ...current, maxPlayers: Math.max(current.members.length, Math.min(modes.max, gameModule?.roomCapacity?.(value) ?? current.maxPlayers)), rulesConfig: value, members: current.members.map((member) => ({ ...member, ready: false })) };
    persistRules(value);
    setRoomBoth(updated);
    transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: updated });
  };
  const Preparation = gameModule?.Preparation;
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
  if (Preparation && (solo || (screen === "lobby" && room?.inLounge && room.phase === "waiting"))) {
    return <><span hidden data-active-match />{voicePanel}<Preparation
      options={GameOptions && <GameOptions online={!solo} localPlayers={solo ? localPlayers : room!.members.length} value={options} onChange={setOptions}
        lobby={!solo && room ? { room, playerId, onAppearance } : undefined} />}
      rules={rulesSchema && <RulesEditor schema={rulesSchema} online={!solo} readOnly={!solo && !isHost}
        value={solo ? rulesConfig : room!.rulesConfig}
        onChange={solo ? value => { setRulesConfig(value); persistRules(value); } : updateRoomRules} />}
      room={solo ? null : room} playerId={playerId} inviteUrl={inviteUrl}
      localName={name} onName={setName} onReady={toggleReady}
      canStart={solo ? modes.keys.includes(localKey(localPlayers)) : !!seatsOpen && canStartRoom(room!)}
      onStart={solo ? beginLocal : startOnlineGame}
      onExit={solo ? () => setIntent("choose") : exitToSetup}
    /></>;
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
        <button onClick={exitToSetup} aria-label="Đóng"><X size={20} /></button>
      </header>

      {screen === "connecting" && <section className="connecting-state"><div className="loading-maze" /><h1>Đang nối đường chơi...</h1><p>Quá trình thường chỉ mất vài giây.</p></section>}

      {(screen === "setup" || screen === "error") && (
        <section className="setup-layout">
          <div className="setup-panel">
            <header className="setup-heading"><h1>{game.online === false ? "Chơi đơn" : "Chọn cách vào trận"}</h1></header>
            {screen === "error" && <div className="error-box"><strong>Chưa kết nối được</strong><span>{error}</span></div>}
            <label className="field"><span>Tên của bạn</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} autoComplete="nickname" placeholder="Ví dụ: Minh" /></label>
            <label className="remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Ghi nhớ tên trên thiết bị này</span></label>

            {intent === "choose" && <div className="mode-grid"><button disabled={!roomOpen} onClick={() => setIntent("create")}><WifiHigh size={27} /><strong>Tạo phòng online</strong><span>{roomOpen ? modes.online.join(", ") + " người" : lockedText}</span></button>{game.localPlayers.length > 0 && <button disabled={!modes.local} onClick={() => setIntent("local")}><Users size={27} /><strong>{game.localPlayers.length === 1 && game.localPlayers[0] === 1 ? "Chơi đơn" : "Chơi local"}</strong><span>{!modes.local ? lockedText : game.localPlayers.length === 1 && game.localPlayers[0] === 1 ? "Luyện tập trên máy của bạn" : "Nhiều người dùng chung một máy"}</span></button>}</div>}
            {intent === "choose" && <form className="join-room-form" onSubmit={(event) => { event.preventDefault(); setIntent("join"); void beginJoin(); }}><label className="field"><span>Đã có ID phòng?</span><input className="room-input" disabled={!roomOpen} aria-label="ID phòng 4 số" value={roomCode} onChange={(event) => setRoomCode(normalizeRoomCode(event.target.value))} maxLength={4} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="Nhập ID 4 số, ví dụ 0427" required /></label><button className="button primary full" disabled={!gameModule || !roomOpen} type="submit">Vào phòng</button></form>}
            {intent === "local" && <><div className="mode-summary"><Users size={25} /><div><strong>{localPlayers === 1 ? "Một mình, theo nhịp của bạn" : "Chơi local"}</strong><span>{localPlayers === 1 ? "Chọn chế độ rồi bắt đầu chơi." : "Mọi người dùng chung một máy"}</span></div></div>{game.localPlayers.length > 1 && <div className="local-player-options" role="group" aria-label="Số người chơi">{game.localPlayers.map((count) => <button key={count} disabled={!modes.keys.includes(localKey(count))} className="button secondary" aria-pressed={localPlayers === count} onClick={() => setLocalPlayers(count)}>{count} người chơi</button>)}</div>}{optionsPanel(false)}<button className="button primary full" disabled={!gameModule || !modes.keys.includes(localKey(localPlayers))} onClick={beginLocal}>{localPlayers === 1 ? "Vào chơi" : "Bắt đầu trận local"}</button></>}
            {intent === "create" && <><div className="mode-summary"><WifiHigh size={25} /><div><strong>Tạo phòng online</strong><span>Mở cho {modes.online.filter(n => n <= (gameModule?.roomCapacity?.(rulesConfig) ?? game.maxPlayers)).join(", ")} người, kết nối trực tiếp qua WebRTC.</span></div></div><button className="button primary full" disabled={!gameModule} onClick={beginCreate}>Tạo phòng mới</button><button className="text-button" onClick={() => setIntent("join")}>Tôi đã có mã phòng</button></>}
            {intent === "join" && <><label className="field"><span>Mã phòng</span><input className="room-input" value={roomCode} onChange={(event) => setRoomCode(normalizeRoomCode(event.target.value))} maxLength={4} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="0427" /></label><button className="button primary full" disabled={!gameModule} onClick={beginJoin}>{screen==="error"&&gameId==="lat-dat"?"Kết nối lại":"Vào phòng"}</button></>}
            {intent !== "choose" && game.online !== false && <button className="text-button" onClick={() => { setIntent("choose"); setError(""); setScreen("setup"); }}>Chọn cách khác</button>}
            {error && screen === "setup" && <p className="inline-error">{error}</p>}
          </div>
        </section>
      )}

      {screen === "lobby" && room && (
        <section className="lobby-layout">
          {ping}
          <div className="room-card">
            {room.inLounge && GameOptions && ownMember && <GameOptions online localPlayers={room.members.length} value={options && typeof options === "object" ? { ...options, takenCharacters: room.members.map((member) => member.character).filter(isTankCharacter) } : options} onChange={(next) => {
              setOptions(next);
              if (gameId === "tank-maze" && next && typeof next === "object" && "character" in next && isTankCharacter(next.character)) changeCharacter(next.character);
            }} />}
            {room.inLounge && rulesSchema && <RulesEditor online occupied={room.members.length} schema={rulesSchema} value={room.rulesConfig} readOnly={!isHost || room.phase !== "waiting"} onChange={updateRoomRules} />}
            <div className="room-code-block"><span>Mã phòng</span><strong>{room.code}</strong><button onClick={async () => { await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }}>{copied ? <Check size={20} /> : <Copy size={20} />} {copied ? "Đã chép" : "Chép link"}</button></div>
            <div className="member-list">
              {Array.from({ length: Math.min(room.maxPlayers, room.members.length + 1) }, (_, index) => {
                const member = room.members[index];
                return member ? <div className="member" key={member.id}><span className="avatar" style={{ background: SEAT_COLORS[member.seat], color: "#fff" }}>{member.name.charAt(0).toUpperCase()}</span><div><strong>{member.name}{member.host ? " (Chủ phòng)" : ""}</strong><span>{!member.connected ? "Đã ngắt kết nối" : room.phase === "playing" ? "Đang trong trận" : member.ready ? "Đã sẵn sàng" : "Chưa sẵn sàng"}</span></div><b className={member.ready ? "ready" : ""}>{member.ready ? <Check size={18} /> : "..."}</b></div> : <div className="member empty" key={index}><span className="avatar"><Users size={19} /></span><div><strong>Đang chờ người chơi</strong><span>Gửi mã hoặc link mời</span></div></div>;
              })}
            </div>
            <RoundQueueList members={room.queue ?? []} playerId={playerId} />
            {!room.inLounge && (isHost ? <button className="button primary full" onClick={openLounge}>Vô game luôn anh em</button> : <p>Chờ chủ phòng đưa cả nhóm vào game.</p>)}
            {gameId === "mist-herd" && room.phase === "playing" ? <p role="status">Trận đang diễn ra. Bạn đã vào hàng đợi và sẽ tự tham gia ván kế tiếp khi có ghế trống.</p> : room.inLounge && <button className={`button full ${ownMember?.ready ? "secondary" : "primary"}`} disabled={room.phase !== "waiting" && room.phase !== "playing"} onClick={toggleReady}>{ownMember?.ready ? "Hủy sẵn sàng" : "Tôi đã sẵn sàng"}</button>}
            {room.phase !== "waiting" && <button className="button secondary full" onClick={exitToSetup}>Rời phòng</button>}
            {room.inLounge && isHost && gameId === "tron-trong-tranh" && <button className="button full host-start" disabled={room.members.filter(member => member.connected).length < room.minPlayers || !seatsOpen} onClick={openLounge}>Vào sảnh game</button>}
            {room.inLounge && isHost && gameId !== "tron-trong-tranh" && <button className="button full host-start" disabled={!canStartRoom(room) || !seatsOpen} onClick={startOnlineGame}>Bắt đầu trận</button>}
            {!seatsOpen && <p role="status">Số người được mở: {modes.online.join(", ")}.</p>}<p className="room-note"><LinkSimple size={16} /> {directOnly ? "Chỉ hỗ trợ kết nối trực tiếp trên bản thử này." : "Phòng ưu tiên P2P trực tiếp, dùng TURN khi cần."} Không chia sẻ mã ra ngoài nhóm.</p>
            <div className={loungeStyles.actions}>{room.phase === "waiting" && <button className="button secondary" onClick={exitToSetup}>Rời phòng</button>}</div>
          </div>
        </section>
      )}
    </main>
  );
}
