"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Player } from "@/core/game/contracts";
import type { Transport } from "@/core/network/transport";
import { PROTOCOL_VERSION, parseProtocolMessage } from "@/core/protocol/messages";
import { renderTankMaze } from "./renderer";
import { tankMazeRules } from "./rules";
import type { TankInput, TankMazeState, TankMazeView } from "./types";

type Props = {
  mode: "local" | "host" | "guest";
  players: [Player, Player];
  playerId: string;
  sessionId: string;
  matchId: string;
  seed: number;
  transport?: Transport | null;
  onExit: () => void;
};

function keysToInput(keys: Set<string>, player: 0 | 1, seq: number): TankInput {
  if (player === 0) return { seq, forward: keys.has("KeyW"), backward: keys.has("KeyS"), turnLeft: keys.has("KeyA"), turnRight: keys.has("KeyD"), fire: keys.has("Space") };
  return { seq, forward: keys.has("ArrowUp"), backward: keys.has("ArrowDown"), turnLeft: keys.has("ArrowLeft"), turnRight: keys.has("ArrowRight"), fire: keys.has("Enter") };
}

function drawCanvas(canvas: HTMLCanvasElement | null, currentView: TankMazeView | null) {
  if (!canvas || !currentView) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const dpr = Math.min(devicePixelRatio, 2);
  renderTankMaze(context, currentView, canvas.width / dpr, canvas.height / dpr);
}

export default function TankMazeGame({ mode, players, playerId, sessionId, matchId, seed, transport, onExit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<TankMazeState | null>(null);
  const viewRef = useRef<TankMazeView | null>(null);
  const keysRef = useRef(new Set<string>());
  const sequenceRef = useRef(0);
  const [view, setView] = useState<TankMazeView | null>(null);
  const [focused, setFocused] = useState(false);

  const publishView = useCallback((next: TankMazeView) => {
    viewRef.current = next;
    setView({ ...next, tanks: next.tanks.map((tank) => ({ ...tank })), bullets: next.bullets.map((bullet) => ({ ...bullet })), scores: { ...next.scores } });
  }, []);

  useEffect(() => {
    if (mode === "guest") {
      if (!transport) return;
      return transport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (message?.type === "STATE" && message.matchId === matchId) publishView(message.payload.view as TankMazeView);
      });
    }

    const state = tankMazeRules.create({ matchId, players, settings: { targetScore: 5, roundSeconds: 90, seed }, random: Math.random });
    stateRef.current = state;
    viewRef.current = tankMazeRules.getPlayerView(state, playerId);
    let unsubscribe = () => {};
    if (mode === "host" && transport) {
      unsubscribe = transport.subscribe((raw) => {
        const message = parseProtocolMessage(raw);
        if (message?.type === "INPUT" && message.matchId === matchId) tankMazeRules.apply(state, players[1].id, message.payload, performance.now());
      });
    }

    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let broadcastAccumulator = 0;
    const tick = (now: number) => {
      const elapsed = Math.min(.1, (now - previous) / 1000);
      previous = now;
      accumulator += elapsed;
      broadcastAccumulator += elapsed;
      while (accumulator >= 1 / 60) {
        tankMazeRules.apply(state, players[0].id, keysToInput(keysRef.current, 0, ++sequenceRef.current), now);
        if (mode === "local") tankMazeRules.apply(state, players[1].id, keysToInput(keysRef.current, 1, ++sequenceRef.current), now);
        tankMazeRules.step(state, 1 / 60, now);
        accumulator -= 1 / 60;
      }
      const nextView = tankMazeRules.getPlayerView(state, playerId);
      viewRef.current = nextView;
      if (broadcastAccumulator >= 1 / 20) {
        publishView(nextView);
        if (mode === "host" && transport) transport.send({ type: "STATE", protocol: PROTOCOL_VERSION, sessionId, matchId, payload: { seq: sequenceRef.current, view: nextView } });
        broadcastAccumulator = 0;
      }
      drawCanvas(canvasRef.current, viewRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); unsubscribe(); stateRef.current = null; };
  }, [matchId, mode, playerId, players, publishView, seed, sessionId, transport]);

  useEffect(() => {
    if (mode !== "guest" || !transport) return;
    const timer = window.setInterval(() => {
      const input = keysToInput(keysRef.current, 0, ++sequenceRef.current);
      transport.send({ type: "INPUT", protocol: PROTOCOL_VERSION, sessionId, matchId, payload: input });
    }, 50);
    return () => window.clearInterval(timer);
  }, [matchId, mode, sessionId, transport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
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
      if (!focused || event.repeat && event.code === "Space") return;
      const allowed = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"];
      if (allowed.includes(event.code)) { event.preventDefault(); keysRef.current.add(event.code); }
    };
    const up = (event: KeyboardEvent) => keysRef.current.delete(event.code);
    const release = () => keysRef.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", release); };
  }, [focused]);

  const scoreA = view?.scores[players[0].id] ?? 0;
  const scoreB = view?.scores[players[1].id] ?? 0;
  return (
    <section className="game-stage">
      <header className="game-hud">
        <div className="score player-one"><span>{players[0].name}</span><strong>{scoreA}</strong></div>
        <div className="round-state"><span>Vòng {view?.round ?? 1}</span><strong>{Math.ceil(view?.roundTime ?? 90)}s</strong></div>
        <div className="score player-two"><strong>{scoreB}</strong><span>{players[1].name}</span></div>
      </header>
      <div className={`canvas-wrap ${focused ? "is-focused" : ""}`} ref={wrapperRef}>
        <canvas ref={canvasRef} tabIndex={0} aria-label="Khu vực chơi Tank Maze" onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); keysRef.current.clear(); }} />
        {!focused && !view?.result && <button className="focus-overlay" onClick={() => canvasRef.current?.focus()}>Nhấn để điều khiển</button>}
        {view?.phase === "round-end" && <div className="round-overlay">Chuẩn bị vòng tiếp theo</div>}
        {view?.result && (
          <div className="result-overlay">
            <p>Trận đấu kết thúc</p>
            <h2>{view.result.standings.find((item) => item.rank === 1)?.playerId === players[0].id ? players[0].name : players[1].name} thắng!</h2>
            <button className="button primary" onClick={onExit}>Về sảnh</button>
          </div>
        )}
      </div>
      <footer className="game-help"><span>{mode === "local" ? "P1: WASD + Space | P2: Mũi tên + Enter" : "WASD + Space"}</span><button onClick={onExit}>Rời trận</button></footer>
    </section>
  );
}
