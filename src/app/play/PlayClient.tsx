"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Peer } from "peerjs";
import { ArrowLeft, Check, Copy, GameController, LinkSimple, Users, WifiHigh, X } from "@phosphor-icons/react";
import type { Player } from "@/core/game/contracts";
import type { PeerHost } from "@/core/network/peer-adapter";
import { connectToPeer, createPeerHost } from "@/core/network/peer-adapter";
import type { Transport } from "@/core/network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import { addMember, canStartRoom, createRoomCode, hostPeerId, normalizeRoomCode, randomId, setReady, type RoomMember, type RoomState } from "@/core/room/room";

const TankMazeGame = dynamic(() => import("@/games/tank-maze/TankMazeGame"), { ssr: false });

type Screen = "setup" | "connecting" | "lobby" | "game" | "error";
type GameStart = { matchId: string; seed: number; players: Player[] };

function cleanName(value: string) {
  return value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export default function PlayClient() {
  const searchParams = useSearchParams();
  const initialRoom = normalizeRoomCode(searchParams.get("room") ?? "");
  const initialMode = searchParams.get("mode") === "local" ? "local" : initialRoom ? "join" : searchParams.get("mode") === "create" ? "create" : "choose";
  const [screen, setScreen] = useState<Screen>("setup");
  const [intent, setIntent] = useState<"choose" | "local" | "create" | "join">(initialMode);
  const [name, setName] = useState("");
  const [remember, setRemember] = useState(false);
  const [localPlayers, setLocalPlayers] = useState<2 | 3>(2);
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [room, setRoom] = useState<RoomState | null>(null);
  const roomRef = useRef<RoomState | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [transport, setTransport] = useState<Transport | null>(null);
  const transportRef = useRef<Transport | null>(null);
  const hostRef = useRef<PeerHost | null>(null);
  const guestPeerRef = useRef<Peer | null>(null);
  const unsubscribeRef = useRef<Array<() => void>>([]);
  const connectionAttemptRef = useRef<AbortController | null>(null);
  const connectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [gameStart, setGameStart] = useState<GameStart | null>(null);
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
    setTransport(null);
  }, []);

  useEffect(() => cleanup, [cleanup]);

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

  const beginLocal = () => {
    const playerName = cleanName(name) || "Người chơi 1";
    persistName(playerName);
    const players: Player[] = [
      { id: "local-1", name: playerName, seat: 0 },
      { id: "local-2", name: "Người chơi 2", seat: 1 },
    ];
    if (localPlayers === 3) players.push({ id: "local-3", name: "Người chơi 3", seat: 2 });
    setPlayerId(players[0].id);
    setGameStart({ matchId: randomId("match"), seed: Math.floor(Math.random() * 1_000_000), players });
    setScreen("game");
  };

  const beginCreate = async () => {
    const playerName = cleanName(name);
    if (!playerName) { setError("Hãy nhập tên trước khi tạo phòng."); return; }
    persistName(playerName);
    const signal = beginConnection();
    try {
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
      hostRef.current = host;
      const hostId = randomId("player");
      setPlayerId(hostId); setRoomCode(code);
      const initialRoomState: RoomState = {
        code, sessionId: randomId("session"), gameId: "tank-maze", phase: "waiting", maxPlayers: 2,
        members: [{ id: hostId, name: playerName, seat: 0, ready: false, host: true, connected: true }],
      };
      setRoomBoth(initialRoomState);

      const stopConnections = host.onConnection((nextTransport) => {
        const stopMessages = nextTransport.subscribe((raw) => {
          const message = parseProtocolMessage(raw);
          const current = roomRef.current;
          if (!message || !current) return;
          if (message.type === "HELLO") {
            if (message.payload.gameId !== "tank-maze") return;
            if (current.members.length >= current.maxPlayers || current.phase !== "waiting") {
              nextTransport.send({ type: "ERROR", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: { code: "ROOM_FULL", message: "Phòng đã đủ người hoặc trận đã bắt đầu." } });
              return;
            }
            setTransport(nextTransport); transportRef.current = nextTransport;
            const guest: RoomMember = { id: randomId("player"), name: cleanName(message.payload.name) || "Khách", seat: 1, ready: false, host: false, connected: true };
            const updated = addMember(current, guest);
            setRoomBoth(updated);
            nextTransport.send({ type: "WELCOME", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: { playerId: guest.id, resumeToken: randomId("resume"), room: updated } });
            nextTransport.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
          }
          if (message.type === "SET_READY" && nextTransport === transportRef.current && message.sessionId === current.sessionId) {
            const guest = current.members.find((member) => !member.host);
            if (!guest) return;
            const updated = setReady(current, guest.id, message.payload.ready);
            setRoomBoth(updated);
            nextTransport.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
          }
        });
        unsubscribeRef.current.push(stopMessages, () => nextTransport.close());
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
    const playerName = cleanName(name);
    const code = normalizeRoomCode(roomCode);
    if (!playerName) { setError("Hãy nhập tên trước khi vào phòng."); return; }
    if (code.length !== 8) { setError("Mã phòng cần đủ 8 ký tự."); return; }
    persistName(playerName);
    const signal = beginConnection();
    try {
      const { peer, transport: nextTransport } = await connectToPeer(hostPeerId(code), signal);
      if (signal.aborted) { nextTransport.close(); peer.destroy(); return; }
      guestPeerRef.current = peer; transportRef.current = nextTransport; setTransport(nextTransport);
      const stopMessages = nextTransport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (!message) return;
        if (message.type === "WELCOME") {
          finishConnection();
          sessionStorage.setItem(`kgt-resume-${code}`, message.payload.resumeToken);
          setPlayerId(message.payload.playerId); setRoomBoth(message.payload.room); setScreen("lobby");
        }
        if (message.type === "ROOM_STATE") setRoomBoth(message.payload);
        if (message.type === "START") {
          const current = roomRef.current;
          if (!current || current.members.length !== 2) return;
          setGameStart({ matchId: message.matchId, seed: message.payload.seed, players: current.members.map(({ id, name, seat }) => ({ id, name, seat })) as [Player, Player] });
          setScreen("game");
        }
        if (message.type === "ERROR") { cleanup(); setError(message.payload.message); setScreen("error"); }
      });
      unsubscribeRef.current.push(stopMessages);
      const stopStatus = nextTransport.subscribeStatus((status) => {
        if (status === "connected") nextTransport.send({ type: "HELLO", protocol: PROTOCOL_VERSION, roomCode: code, payload: { name: playerName, gameId: "tank-maze" } });
        if (status === "error" || status === "closed") {
          cleanup(); setError("Không kết nối được tới chủ phòng. Kiểm tra mã phòng và đảm bảo chủ phòng vẫn mở tab. Nếu mã đúng, hãy thử lại hoặc đổi mạng."); setScreen("error");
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
    const member = current.members.find((item) => item.id === playerId);
    if (!member) return;
    const ready = !member.ready;
    if (member.host) {
      const updated = setReady(current, playerId, ready); setRoomBoth(updated);
      transportRef.current?.send({ type: "ROOM_STATE", protocol: PROTOCOL_VERSION, sessionId: updated.sessionId, payload: updated });
    } else transportRef.current?.send({ type: "SET_READY", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, payload: { ready } });
  };

  const startOnlineGame = () => {
    const current = roomRef.current;
    if (!current || !canStartRoom(current) || current.members.length !== 2) return;
    const matchId = randomId("match");
    const seed = Math.floor(Math.random() * 1_000_000);
    const players = current.members.map(({ id, name, seat }) => ({ id, name, seat })) as [Player, Player];
    transportRef.current?.send({ type: "START", protocol: PROTOCOL_VERSION, sessionId: current.sessionId, matchId, payload: { countdownMs: 1200, seed } });
    setGameStart({ matchId, seed, players }); setScreen("game");
  };

  const exitToSetup = () => { cleanup(); setGameStart(null); setRoom(null); roomRef.current = null; setScreen("setup"); };
  const isHost = room?.members.find((member) => member.id === playerId)?.host ?? false;
  const ownMember = room?.members.find((member) => member.id === playerId);
  const inviteUrl = useMemo(() => typeof window === "undefined" || !room ? "" : `${window.location.origin}/play/?game=tank-maze&room=${room.code}`, [room]);

  if (screen === "game" && gameStart) {
    return <TankMazeGame mode={intent === "local" ? "local" : isHost ? "host" : "guest"} players={gameStart.players} playerId={playerId} sessionId={room?.sessionId ?? "local"} matchId={gameStart.matchId} seed={gameStart.seed} transport={transport} onExit={exitToSetup} />;
  }

  return (
    <main className="play-page">
      <header className="play-header">
        <Link href="/"><ArrowLeft size={20} /> Trang chủ</Link>
        <div><GameController size={21} weight="fill" /> Tank Maze</div>
        <button onClick={exitToSetup} aria-label="Đóng"><X size={20} /></button>
      </header>

      {screen === "connecting" && <section className="connecting-state"><div className="loading-maze" /><h1>Đang nối đường chơi...</h1><p>Quá trình thường chỉ mất vài giây.</p></section>}

      {(screen === "setup" || screen === "error") && (
        <section className="setup-layout">
          <div className="setup-intro">
            <p className="kicker">Sảnh Tank Maze</p>
            <h1>Chọn cách<br />vào trận.</h1>
            <p>Chơi chung bàn phím hoặc tạo phòng riêng cho hai thiết bị.</p>
          </div>
          <div className="setup-panel">
            {screen === "error" && <div className="error-box"><strong>Chưa kết nối được</strong><span>{error}</span></div>}
            <label className="field"><span>Tên của bạn</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} autoComplete="nickname" placeholder="Ví dụ: Minh" /></label>
            <label className="remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Ghi nhớ tên trên thiết bị này</span></label>

            {intent === "choose" && <div className="mode-grid"><button onClick={() => setIntent("create")}><WifiHigh size={27} /><strong>Tạo phòng online</strong><span>Lấy mã để rủ một người bạn</span></button><button onClick={() => setIntent("local")}><Users size={27} /><strong>Chơi local</strong><span>Hai người dùng chung bàn phím</span></button></div>}
            {intent === "local" && <><div className="mode-summary"><Users size={25} /><div><strong>Chơi local kiểu AZ</strong><span>P1: ESDF + Q · P2: Mũi tên + M · P3: Chuột</span></div></div><div className="local-player-options" role="group" aria-label="Số người chơi">{([2, 3] as const).map((count) => <button key={count} className="button secondary" aria-pressed={localPlayers === count} onClick={() => setLocalPlayers(count)}>{count} người chơi</button>)}</div><button className="button primary full" onClick={beginLocal}>Bắt đầu trận local</button></>}
            {intent === "create" && <><div className="mode-summary"><WifiHigh size={25} /><div><strong>Tạo phòng online</strong><span>Kết nối trực tiếp giữa hai trình duyệt qua WebRTC.</span></div></div><button className="button primary full" onClick={beginCreate}>Tạo phòng mới</button><button className="text-button" onClick={() => setIntent("join")}>Tôi đã có mã phòng</button></>}
            {intent === "join" && <><label className="field"><span>Mã phòng</span><input className="room-input" value={roomCode} onChange={(event) => setRoomCode(normalizeRoomCode(event.target.value))} maxLength={8} placeholder="AB7K9Q2X" /></label><button className="button primary full" onClick={beginJoin}>Vào phòng</button></>}
            {intent !== "choose" && <button className="text-button" onClick={() => { setIntent("choose"); setError(""); setScreen("setup"); }}>Chọn cách khác</button>}
            {error && screen === "setup" && <p className="inline-error">{error}</p>}
          </div>
        </section>
      )}

      {screen === "lobby" && room && (
        <section className="lobby-layout">
          <div className="lobby-title"><p className="kicker">Phòng chờ</p><h1>Chờ đủ đội,<br />rồi vào mê cung.</h1></div>
          <div className="room-card">
            <div className="room-code-block"><span>Mã phòng</span><strong>{room.code}</strong><button onClick={async () => { await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }}>{copied ? <Check size={20} /> : <Copy size={20} />} {copied ? "Đã chép" : "Chép link"}</button></div>
            <div className="member-list">
              {Array.from({ length: room.maxPlayers }, (_, index) => {
                const member = room.members[index];
                return member ? <div className="member" key={member.id}><span className={`avatar seat-${member.seat}`}>{member.name.charAt(0).toUpperCase()}</span><div><strong>{member.name}{member.host ? " (Chủ phòng)" : ""}</strong><span>{member.ready ? "Đã sẵn sàng" : "Chưa sẵn sàng"}</span></div><b className={member.ready ? "ready" : ""}>{member.ready ? <Check size={18} /> : "..."}</b></div> : <div className="member empty" key={index}><span className="avatar"><Users size={19} /></span><div><strong>Đang chờ người chơi</strong><span>Gửi mã hoặc link mời</span></div></div>;
              })}
            </div>
            <button className={`button full ${ownMember?.ready ? "secondary" : "primary"}`} onClick={toggleReady}>{ownMember?.ready ? "Hủy sẵn sàng" : "Tôi đã sẵn sàng"}</button>
            {isHost && <button className="button full host-start" disabled={!canStartRoom(room)} onClick={startOnlineGame}>Bắt đầu trận</button>}
            <p className="room-note"><LinkSimple size={16} /> Phòng dùng kết nối trực tiếp. Không chia sẻ mã ra ngoài nhóm.</p>
          </div>
        </section>
      )}
    </main>
  );
}
