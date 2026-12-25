"use client";
import { policyNow, refreshPolicy, usePolicy } from "@/core/release/client";
import { canPlay } from "@/core/release/policy";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { ArrowLeft, ArrowsOut } from "@phosphor-icons/react";
import type { GameViewProps } from "@/core/game/client";
import GameAvatar from "@/components/GameAvatar";
import { createPairRuntime, usesPairServer } from "@/core/network/pair-runtime";
import { createGameRuntime } from "@/core/game/runtime";
import { caroRules } from "../logic/rules";
import type { CaroOptions, CaroView } from "../logic/types";
import { drawBoard, type Camera } from "./rendering/draw-board";
import { RoundResult, SurrenderButton } from "./RoundControls";
import styles from "./caro.module.css";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";

export default function CaroGame({ mode, players, playerId, sessionId, matchId, seed, options, transport, onExit }: GameViewProps<CaroOptions>) {
  const canvas = useRef<HTMLCanvasElement>(null); const runtimeRef = useRef<{dispatch:(action:unknown,actor?:string)=>void} | null>(null); const viewRef = useRef<CaroView | null>(null); const hoverRef = useRef<{ x: number; y: number } | null>(null); const camera = useRef<Camera>({ x: 0, y: 0, zoom: 1 }); const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const spaceHeld = useRef(false);
  const [view, setView] = useState<CaroView | null>(null); const [fullscreen, setFullscreen] = useState(false); const [spaceMode, setSpaceMode] = useState(false); const [isPanning, setIsPanning] = useState(false); const [musicVolume, setMusicVolume] = useState(.55); const [sfxVolume, setSfxVolume] = useState(.8); const audio = useRef<{ context: AudioContext; timer: number | null } | null>(null); const musicVolumeRef = useRef(.55); const musicStep = useRef(0);
  const invalidate = useRef(() => {});
  useEffect(() => {
    let raf = 0;
    const redraw = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (canvas.current) drawBoard(canvas.current, viewRef.current, camera.current, hoverRef.current,
          mode === "local" || viewRef.current?.currentPlayerId === playerId);
      });
    };
    invalidate.current = redraw;
    const observer = new ResizeObserver(redraw);
    const board = canvas.current;
    const zoom = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      event.preventDefault();
      camera.current.zoom = Math.max(.45, Math.min(2.4, camera.current.zoom * (event.deltaY > 0 ? .9 : 1.1)));
      hoverRef.current = null;
      redraw();
    };
    if (board) {
      observer.observe(board);
      board.addEventListener("wheel", zoom, { passive: false });
    }
    window.addEventListener("resize", redraw);
    function onView(next:CaroView) {
        if (viewRef.current?.round !== next.round) {
          camera.current = { x: 0, y: 0, zoom: 1 };
          hoverRef.current = null;
        }
        viewRef.current = next;
        setView(next);
        redraw();
    }
    const runtime = mode!=="local" && usesPairServer("caro",players.length)
      ? createPairRuntime("caro",sessionId,matchId,players,playerId,onView)
      : createGameRuntime({
        allowAction: action => action.type !== "rematch" || canPlay(policyNow(), "caro", mode === "local" ? "local-2" : "online-2"),
        rules: caroRules, mode, players, playerId, sessionId, matchId, transport, settings: options, random: () => 0, onView,
      });
    runtimeRef.current = {dispatch:(action,actor)=>{ const parsed=caroRules.parseAction(action); if(parsed) runtime.dispatch(parsed,actor); }};
    redraw();
    return () => {
      window.removeEventListener("resize", redraw);
      observer.disconnect();
      board?.removeEventListener("wheel", zoom);
      cancelAnimationFrame(raf);
      runtime.dispose();
      runtimeRef.current = null;
    };
  }, [mode, players, playerId, sessionId, matchId, options, transport, seed]);
  useEffect(() => { const releaseSpace = () => { drag.current = null; spaceHeld.current = false; setSpaceMode(false); setIsPanning(false); }; const onKeyDown = (event: KeyboardEvent) => { if (event.target instanceof Element && event.target.closest("input,textarea,select,button,[contenteditable]")) return; if (event.code !== "Space" && event.key !== " ") return; event.preventDefault(); if (!spaceHeld.current) { spaceHeld.current = true; setSpaceMode(true); } }; const onKeyUp = (event: KeyboardEvent) => { if (event.code !== "Space" && event.key !== " ") return; event.preventDefault(); releaseSpace(); }; window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", releaseSpace); return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", releaseSpace); releaseSpace(); }; }, []);
  useEffect(() => () => { audio.current?.context.close(); if (audio.current?.timer) window.clearInterval(audio.current.timer); }, []);
  const ensureAudio = () => { if (typeof window === "undefined") return null; if (!audio.current) { const context = new AudioContext(); audio.current = { context, timer: null }; } if (audio.current.context.state === "suspended") void audio.current.context.resume(); if (!audio.current.timer && musicVolumeRef.current > 0) { audio.current.timer = window.setInterval(() => { const melody = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23]; playTone(melody[musicStep.current++ % melody.length], .42, musicVolumeRef.current * .09); }, 620); } return audio.current.context; };
  const playTone = (frequency: number, duration: number, volume: number) => { const context = audio.current?.context; if (!context || volume <= 0) return; const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.type = "sine"; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(Math.max(.0001, volume), context.currentTime + .015); gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration); oscillator.connect(gain).connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + duration + .02); };
  const updateMusicVolume = (value: number) => { musicVolumeRef.current = value; setMusicVolume(value); if (value > 0) ensureAudio(); if (audio.current?.timer && value === 0) { window.clearInterval(audio.current.timer); audio.current.timer = null; } };
  const worldCell = (event: PointerEvent<HTMLCanvasElement>) => { const rect = event.currentTarget.getBoundingClientRect(); const cell = 38 * camera.current.zoom; return { x: Math.floor((event.clientX - rect.left - rect.width / 2) / cell + camera.current.x + .5), y: Math.floor((event.clientY - rect.top - rect.height / 2) / cell + camera.current.y + .5) }; };
  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => { if (event.button === 2 || (event.button === 0 && spaceHeld.current)) { drag.current = { x: event.clientX, y: event.clientY, cx: camera.current.x, cy: camera.current.y }; setIsPanning(true); event.currentTarget.setPointerCapture(event.pointerId); return; } if (event.button !== 0) return; ensureAudio(); const point = worldCell(event); const actor = mode === "local" ? view?.currentPlayerId : playerId; if (view?.phase === "playing" && actor && (mode === "local" || view.currentPlayerId === playerId)) { runtimeRef.current?.dispatch({ type: "place", ...point }, actor); hoverRef.current = null; invalidate.current(); playTone(520, .09, sfxVolume * .12); } };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => { if (drag.current) { const cell = 38 * camera.current.zoom; camera.current.x = drag.current.cx - (event.clientX - drag.current.x) / cell; camera.current.y = drag.current.cy - (event.clientY - drag.current.y) / cell; invalidate.current(); return; } const cell = worldCell(event); if (cell.x !== hoverRef.current?.x || cell.y !== hoverRef.current?.y) { hoverRef.current = cell; invalidate.current(); } };
  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => { if (drag.current) { drag.current = null; setIsPanning(spaceHeld.current); event.currentTarget.releasePointerCapture(event.pointerId); } };
  const currentPlayer = view?.players.find((player) => player.id === view.currentPlayerId);
  const winner = view?.players.find((player) => player.id === view.winnerId);
  const scoreCard = (player: CaroView["players"][number] | undefined) => player && <div className={`${styles.player} ${view?.currentPlayerId === player.id && view.phase === "playing" ? styles.active : ""}`} key={player.id}><AnimalAvatar name={player.name} size={40} /><span className={`${styles.dot} ${view?.players[0]?.id === player.id ? styles.xDot : styles.oDot}`}>{view?.players[0]?.id === player.id ? "X" : "O"}</span><div><strong>{player.name}</strong><small>{view?.phase === "finished" ? (player.id === view.winnerId ? "Thắng" : "Thua") : player.id === view?.currentPlayerId ? "Đang đi" : "Chờ lượt"}</small></div><span className={styles.wins}>{view?.scores[player.id] ?? 0}</span></div>;
  const actor = mode === "local" ? view?.currentPlayerId : playerId;
  const key = mode === "local" ? "local-2" : "online-2";
  const canRematch = canPlay(usePolicy(), "caro", key);
  const rematch = async () => {
    const runtime = runtimeRef.current;
    if (canPlay(await refreshPolicy(), "caro", key) && runtime === runtimeRef.current)
      runtime?.dispatch({ type: "rematch" }, actor);
  };
  return <main className={`${styles.game} ${fullscreen ? styles.fullscreen : ""}`}>
    <header className={styles.header}><button onClick={onExit}><ArrowLeft size={19}/> Rời sảnh</button><h1><GameAvatar/> Caro <span>năm quân liên tiếp</span></h1></header>
    <section className={styles.score} aria-label="Người chơi">
      <h2 className={styles.panelHead}>Người chơi</h2>
      {scoreCard(view?.players[0])}
      <div className={styles.turn} aria-live="polite">
        {view && <>Ván {view.round} · {view.phase === "finished" ? `${winner?.name} thắng`
          : view.moveCount === 0 ? `${currentPlayer?.name} đi trước` : `Lượt của ${currentPlayer?.name}`}</>}
      </div>
      {scoreCard(view?.players[1])}
    </section>
    <div className={styles.boardLayout}>
      <div className={styles.arena}><canvas ref={canvas} className={`${styles.canvas} ${isPanning ? styles.panActive : spaceMode ? styles.panReady : ""}`} onPointerMove={onPointerMove} onPointerLeave={() => { hoverRef.current = null; invalidate.current(); }} onPointerUp={onPointerUp} onPointerDown={onPointerDown} onContextMenu={(event) => event.preventDefault()} onLostPointerCapture={() => { drag.current = null; setIsPanning(false); }} aria-label="Bàn cờ Caro vô hạn"/>{view?.phase === "finished" && <RoundResult view={view} rematch={canRematch ? rematch : undefined} />}</div>
      <aside className={styles.settings}><header><h2>Cài đặt</h2></header><div className={styles.settingsActions}><button onClick={() => { camera.current = { x: 0, y: 0, zoom: 1 }; invalidate.current(); }}>Đặt lại bản đồ</button><button onClick={() => setFullscreen((value) => !value)}><ArrowsOut size={16}/> {fullscreen ? "Thu nhỏ map" : "Toàn màn hình"}</button>
        {view?.phase === "playing" && actor && <SurrenderButton key={view.round} view={view} actor={actor}
          onConfirm={() => runtimeRef.current?.dispatch({ type: "surrender", round: view.round }, actor)} />}
        <button className={styles.leaveButton} onClick={onExit}>Rời trận</button></div><label>Nhạc nền <output>{Math.round(musicVolume * 100)}%</output><input type="range" min="0" max="1" step=".05" value={musicVolume} onChange={(event) => { ensureAudio(); updateMusicVolume(Number(event.target.value)); }}/></label><label>Âm thanh đặt quân <output>{Math.round(sfxVolume * 100)}%</output><input type="range" min="0" max="1" step=".05" value={sfxVolume} onChange={(event) => setSfxVolume(Number(event.target.value))}/></label><p className={styles.settingsHelp}>Bấm vào ô để đặt quân. Giữ Space rồi kéo để di chuyển bàn cờ vô hạn.</p></aside>
    </div>
    <p className={styles.hint}>Giữ <kbd>Space</kbd> rồi kéo chuột để trượt bản đồ · Bấm trực tiếp để đặt quân · Lăn chuột để thu/phóng</p>
  </main>;
}
