"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import { renderTankMaze } from "./renderer";
import { SEAT_COLORS } from "@/core/room/room";
import type { GameViewProps } from "@/core/game/client";
import type { TankMazeOptions } from "./ControlOptions";
import { tankMazeRules } from "../logic/rules";
import { WEAPONS } from "../logic/weapons";
import { Crosshair, Lightning, Rocket, ListBullets, SpeakerHigh, SpeakerSlash, MusicNotes, Bomb, StarFour } from "@phosphor-icons/react";
import { TankScoreIcon } from "./TankScoreIcon";
import { TankAudio } from "./audio";
import { CONTROL_KEYS, CONTROL_SCHEMES, schemeInput, type ControlScheme } from "./controls";
import type { TankMazeState, TankMazeView } from "../logic/types";

function drawCanvas(canvas: HTMLCanvasElement | null, currentView: TankMazeView | null, animate = false) {
  if (!canvas || !currentView) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const dpr = Math.min(devicePixelRatio, 2);
  renderTankMaze(context, currentView, canvas.width / dpr, canvas.height / dpr, animate);
}

export default function TankMazeGame({ mode, players, playerId, sessionId, matchId, seed, transport, options, onExit }: GameViewProps<TankMazeOptions>) {
  // Local: one scheme per player. Online: [own scheme].
  const controls = useMemo<ControlScheme[]>(() => mode === "local" ? options.local : [options.online], [mode, options]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<TankMazeState | null>(null);
  const viewRef = useRef<TankMazeView | null>(null);
  const keysRef = useRef(new Set<string>());
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  const sequenceRef = useRef(0);
  const [view, setView] = useState<TankMazeView | null>(null);
  const [focused, setFocused] = useState(false);
  const activeRef = useRef(false);
  const [started, setStarted] = useState(false);
  const audioRef = useRef<TankAudio | null>(null);
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);

  useEffect(() => {
    audioRef.current = new TankAudio();
    return () => { audioRef.current?.close(); audioRef.current = null; };
  }, []);

  const releaseControls = useCallback(() => {
    activeRef.current = false;
    audioRef.current?.setActive(false);
    setFocused(false);
    keysRef.current.clear();
  }, []);

  const publishView = useCallback((next: TankMazeView) => {
    audioRef.current?.observe(next, activeRef.current && !document.hidden && document.hasFocus());
    viewRef.current = next;
    setView({ ...next, tanks: next.tanks.map((tank) => ({ ...tank })), bullets: next.bullets.map((bullet) => ({ ...bullet })), scores: { ...next.scores } });
  }, []);

  useEffect(() => {
    if (mode === "guest") {
      if (!transport) return;
      const unsubscribe = transport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (message?.type === "STATE" && message.matchId === matchId) publishView(message.payload.view as TankMazeView);
      });
      let frame = 0;
      const draw = () => {
        drawCanvas(canvasRef.current, viewRef.current, activeRef.current && !document.hidden);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
      return () => { unsubscribe(); cancelAnimationFrame(frame); };
    }

    const state = tankMazeRules.create({ matchId, players, settings: { roundSeconds: 90, seed }, random: Math.random });
    stateRef.current = state;
    viewRef.current = tankMazeRules.getPlayerView(state, playerId);
    let unsubscribe = () => {};
    if (mode === "host" && transport) {
      unsubscribe = transport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        // senderId is stamped by the host per connection, never trusted from the guest.
        const senderId = (raw as { senderId?: unknown }).senderId;
        if (message?.type === "INPUT" && message.matchId === matchId && typeof senderId === "string" && senderId !== playerId) {
          const input = tankMazeRules.parseAction(message.payload);
          if (input) tankMazeRules.apply(state, senderId, input, performance.now());
        }
      });
    }

    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let broadcastAccumulator = 0;
    const tick = (now: number) => {
      const elapsed = Math.min(.1, (now - previous) / 1000);
      previous = now;
      if (mode === "local" && !activeRef.current) {
        accumulator = 0;
        drawCanvas(canvasRef.current, viewRef.current);
        frame = requestAnimationFrame(tick);
        return;
      }
      accumulator += elapsed;
      broadcastAccumulator += elapsed;
      while (accumulator >= 1 / 60) {
        const controlled = mode === "local" ? players : players.filter((player) => player.id === playerId);
        controlled.forEach((player, index) => {
          const tank = state.tanks.find((item) => item.playerId === player.id);
          tankMazeRules.apply(state, player.id, schemeInput(controls[index] ?? "wasd", keysRef.current, tank, mouseRef.current, ++sequenceRef.current), now);
        });
        tankMazeRules.step(state, 1 / 60, now);
        accumulator -= 1 / 60;
      }
      const nextView = tankMazeRules.getPlayerView(state, playerId);
      audioRef.current?.observe(nextView, activeRef.current && !document.hidden && document.hasFocus());
      viewRef.current = nextView;
      if (broadcastAccumulator >= 1 / 20) {
        publishView(nextView);
        if (mode === "host" && transport) transport.send({ type: "STATE", protocol: PROTOCOL_VERSION, sessionId, matchId, payload: { seq: sequenceRef.current, view: nextView } });
        broadcastAccumulator = 0;
      }
      drawCanvas(canvasRef.current, viewRef.current, activeRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); unsubscribe(); stateRef.current = null; };
  }, [controls, matchId, mode, playerId, players, publishView, seed, sessionId, transport]);

  useEffect(() => {
    if (mode !== "guest" || !transport) return;
    const timer = window.setInterval(() => {
      const tank = viewRef.current?.tanks.find((item) => item.playerId === playerId);
      const input = schemeInput(controls[0] ?? "wasd", keysRef.current, tank, mouseRef.current, ++sequenceRef.current);
      transport.send({ type: "INPUT", protocol: PROTOCOL_VERSION, sessionId, matchId, payload: input });
    }, 50);
    return () => window.clearInterval(timer);
  }, [controls, matchId, mode, playerId, sessionId, transport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const resize = () => {
      const rect = { width: wrapper.clientWidth, height: wrapper.clientHeight };
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const context = canvas.getContext("2d");
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCanvas(canvas, viewRef.current);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(wrapper);
    resize();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === "Escape" && focused && mode === "local") {
        canvasRef.current?.blur();
        releaseControls();
        return;
      }
      if (!focused || event.repeat && event.code === "Space") return;
      if (CONTROL_KEYS.includes(event.code)) { event.preventDefault(); keysRef.current.add(event.code); }
    };
    const up = (event: KeyboardEvent) => keysRef.current.delete(event.code);
    const pointerUp = () => keysRef.current.delete("Mouse0");
    const release = () => {
      keysRef.current.clear();
      audioRef.current?.setActive(false);
      if (mode === "local") releaseControls();
    };
    const visibility = () => { if (document.hidden) release(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("pointerup", pointerUp); window.removeEventListener("blur", release); document.removeEventListener("visibilitychange", visibility); };
  }, [focused, mode, releaseControls]);

  const weaponIcons = { laser: Lightning, shotgun: Crosshair, gatling: ListBullets, homing: Rocket, frag: Bomb, mine: StarFour, deathray: Lightning };
  const usesMouse = controls.includes("mouse");
  const controlHelp = (mode === "local" ? players : players.filter((player) => player.id === playerId)).map((player, index) => ({ player, scheme: CONTROL_SCHEMES[controls[index] ?? "wasd"] }));
  const winner = players.find((player) => player.id === view?.result?.standings.find((item) => item.rank === 1)?.playerId);
  return (
    <section className="game-stage">
      <header className="game-hud classic-scoreboard" aria-label="Tỉ số" aria-live="polite">
        {players.map((player) => <div className="classic-score" style={{ color: SEAT_COLORS[player.seat] }} key={player.id} title={player.name}><TankScoreIcon color={SEAT_COLORS[player.seat]} /><strong aria-label={`${player.name}: ${view?.scores[player.id] ?? 0} điểm`}>{view?.scores[player.id] ?? 0}</strong></div>)}
      </header>
      <div className={`canvas-wrap ${focused ? "is-focused" : ""}`} ref={wrapperRef}>
        <canvas ref={canvasRef} tabIndex={0} aria-label="Khu vực chơi Tank Maze" aria-describedby="game-controls" onFocus={() => { audioRef.current?.unlock(); activeRef.current = true; setFocused(true); setStarted(true); }} onBlur={releaseControls} onPointerMove={(event) => {
          const maze = viewRef.current?.maze;
          if (!maze || !usesMouse) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const scale = Math.min(rect.width / maze.width, rect.height / maze.height);
          mouseRef.current = { x: (event.clientX - rect.left - (rect.width - maze.width * scale) / 2) / scale, y: (event.clientY - rect.top - (rect.height - maze.height * scale)) / scale };
        }} onPointerDown={(event) => { if (event.button === 0 && usesMouse) keysRef.current.add("Mouse0"); }} onPointerLeave={() => { mouseRef.current = null; keysRef.current.delete("Mouse0"); }} />
        {!focused && !view?.result && <div className="focus-overlay"><div className="game-prompt"><h1>{mode === "local" ? started ? "Đã tạm dừng" : "Sẵn sàng chưa?" : "Vào trận Tank Maze"}</h1><p>{mode === "local" ? "Chung bàn phím và chuột. Thắng mỗi vòng được 1 điểm, chơi bao lâu tùy bạn." : "Trận online vẫn tiếp tục khi bạn rời điều khiển."}</p><button className="button primary" onClick={() => canvasRef.current?.focus()}>{started ? "Tiếp tục chơi" : "Sẵn sàng, vào trận"}</button><span>{mode === "local" ? "Esc để tạm dừng" : `${controlHelp[0]?.scheme.move} để di chuyển · ${controlHelp[0]?.scheme.fire} để bắn`}</span></div></div>}
        {view?.phase === "round-end" && !view.lasers?.length && (focused || mode !== "local") && <div className="round-overlay" role="status">Chuẩn bị vòng tiếp theo</div>}
        {view?.result && (
          <div className="result-overlay">
            <p>Trận đấu kết thúc</p>
            <h2>{winner?.name ?? "Không ai"} thắng!</h2>
            <button className="button primary" onClick={onExit}>Về sảnh</button>
          </div>
        )}
      </div>
      <div className="weapon-bar" aria-label="Vũ khí đang dùng" aria-live="polite">{players.map((player, index) => {
        const tank = view?.tanks.find((item) => item.playerId === player.id);
        const weapon = tank?.weapon;
        const Icon = weapon ? weaponIcons[weapon] : Crosshair;
        const status = tank && tank.charge > 0 ? `Nạp ${tank.charge.toFixed(1)}s` : weapon === "frag" && tank?.ammo === 0 ? "Bấm lại: nổ" : null;
        return <span key={player.id} className="weapon-status" title={player.name}><b style={{ color: SEAT_COLORS[player.seat] }}>{mode === "local" ? `P${index + 1}` : player.name}</b><span className="weapon-badge"><Icon size={19} weight="fill" /></span><span>{weapon ? WEAPONS[weapon].name : "Đạn thường"}</span>{weapon && <strong>{status ?? tank.ammo}</strong>}</span>;
      })}<details className="weapon-guide"><summary>Vật phẩm</summary><div><p>Lái xe qua hộp để nhặt. Dùng phím bắn hiện tại; hết đạn sẽ về đạn thường.</p>{Object.entries(WEAPONS).map(([kind, weapon]) => { const Icon = weaponIcons[kind as keyof typeof weaponIcons]; return <p key={kind}><span className="weapon-badge"><Icon size={19} weight="fill" /></span><strong>{weapon.name}</strong> — {weapon.description}</p>; })}</div></details></div>
      <footer className="game-help"><div className="game-controls" id="game-controls">{controlHelp.map(({ player, scheme }, index) => <span key={player.id}><b style={{ color: SEAT_COLORS[player.seat] }}>{mode === "local" ? `P${index + 1}` : "Bạn"}</b> <kbd>{scheme.move}</kbd> di chuyển <kbd>{scheme.fire}</kbd> bắn</span>)}</div><span className="round-label">Vòng {view?.round ?? 1}</span><button className="sound-toggle music-toggle" aria-label={musicEnabled ? "Tắt nhạc nền" : "Bật nhạc nền"} aria-pressed={musicEnabled} onPointerDown={(event) => event.preventDefault()} onClick={() => { audioRef.current?.unlock(); audioRef.current?.setMusicEnabled(!musicEnabled); setMusicEnabled(!musicEnabled); }}><MusicNotes size={20} weight={musicEnabled ? "fill" : "regular"} /><span>Nhạc nền</span></button><button className="sound-toggle" aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"} aria-pressed={!muted} onPointerDown={(event) => event.preventDefault()} onClick={() => { audioRef.current?.unlock(); audioRef.current?.setMuted(!muted); setMuted(!muted); }}>{muted ? <SpeakerSlash size={20} /> : <SpeakerHigh size={20} />}<span>{muted ? "Tắt tiếng" : "Âm thanh"}</span></button><button onClick={onExit}>Rời trận</button></footer>
    </section>
  );
}
