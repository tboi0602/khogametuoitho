"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createRenderQuality } from "@/core/game/render-quality";
import { createGameRuntime, matchRole } from "@/core/game/runtime";
import { parseRoomRules } from "../logic/settings";
import { renderTankMaze } from "./rendering/renderer";
import { tankIdentity } from "./rendering/characters/tank/identity";
import type { GameViewProps } from "@/core/game/client";
import type { TankMazeOptions } from "./ControlOptions";
import { tankMazeRules } from "../logic/rules";
import { setRoundPlayers } from "../logic/round-roster";
import { WEAPONS } from "../logic/weapons";
import { Crosshair, Lightning, Rocket, ListBullets, Gear, ArrowsOut, Bomb, StarFour } from "@phosphor-icons/react";
import { TankAvatar } from "./rendering/characters/tank/TankAvatar";
import { preloadSprites } from "./rendering/characters/tank/sprites";
import { preloadPickupAssets } from "./rendering/assets";
import { TankAudio } from "./audio";
import { createMazeCodec } from "./maze-codec";
import { createSnapshotInterpolator } from "./snapshot-interpolation";
import { echoDelay } from "@/core/netcode/echo-delay";
import { createSendGate } from "@/core/netcode/send-gate";
import { RoundNotice } from "./components/RoundNotice";
import { controlHelpFor, DEFAULT_KEY_BINDINGS, parseKeyBindings, schemeInput, updateMouseButtons, type ControlScheme, type KeyBindings } from "./controls";
import { KeyBindingsEditor } from "./components/KeyBindingsEditor";
import type { TankInput, TankMazeView } from "../logic/types";

const KEY_BINDINGS_STORAGE = "kgt:tank-maze:keys:v1";

function loadKeyBindings(): KeyBindings {
  try { return parseKeyBindings(JSON.parse(localStorage.getItem(KEY_BINDINGS_STORAGE) ?? "null")); }
  catch { return DEFAULT_KEY_BINDINGS; }
}

const pixelRatios = new WeakMap<HTMLCanvasElement, number>();

function drawCanvas(canvas: HTMLCanvasElement | null, currentView: TankMazeView | null, animate = false) {
  if (!canvas || !currentView) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const dpr = pixelRatios.get(canvas) ?? 1;
  renderTankMaze(context, currentView, canvas.width / dpr, canvas.height / dpr, animate);
}

export default function TankMazeGame({ mode: originalMode, players, playerId, sessionId, matchId, seed, transport, options, rulesConfig, getRoundPlayers, onMatchEnd, onExit }: GameViewProps<TankMazeOptions>) {
  const { serverHosted: server, remote } = matchRole("tank-maze", originalMode, players.length);
  const mode = remote ? "guest" : originalMode;
  const roomRules = useMemo(() => parseRoomRules(rulesConfig), [rulesConfig]);
  const roundPlayersRef = useRef(getRoundPlayers);
  useEffect(() => { roundPlayersRef.current = getRoundPlayers; }, [getRoundPlayers]);
  const matchEndRef = useRef(onMatchEnd);
  useEffect(() => { matchEndRef.current = onMatchEnd; }, [onMatchEnd]);
  // Local: one scheme per player. Online: [own scheme].
  const controls = useMemo<ControlScheme[]>(() => mode === "local" ? options.local : [options.online], [mode, options]);
  const [keyBindings, setKeyBindings] = useState(loadKeyBindings);
  // Input loops read new bindings without recreating the match runtime.
  const keyBindingsRef = useRef(keyBindings);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const adjustQuality = useRef<(now: number) => void>(() => { });
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dispatchRef = useRef<((action: TankInput) => void) | null>(null);
  const interpolationRef = useRef(createSnapshotInterpolator());
  const lastInput = useRef<TankInput | null>(null);
  const sendGuestInputRef = useRef<(() => void) | null>(null);
  const viewRef = useRef<TankMazeView | null>(null);
  const keysRef = useRef(new Set<string>());
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  const sequenceRef = useRef(0);
  const [view, setView] = useState<TankMazeView | null>(null);
  const [stale, setStale] = useState(false);
  const [focused, setFocused] = useState(false);
  const activeRef = useRef(false);
  const [started, setStarted] = useState(false);
  const audioRef = useRef<TankAudio | null>(null);
  const [volume, setVolume] = useState(100);
  const [musicVolume, setMusicVolume] = useState(100);
  const stageRef = useRef<HTMLElement>(null);
  const settingsRef = useRef<HTMLDialogElement>(null);
  const [fullscreenError, setFullscreenError] = useState("");
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetProgress, setAssetProgress] = useState(0);
  const [assetError, setAssetError] = useState("");
  const [arenaSize, setArenaSize] = useState({ width: 800, height: 450 });
  const arenaRef = useRef<HTMLDivElement>(null);
  const ratio = view ? view.maze.width / view.maze.height : 16 / 9;
  useEffect(() => {
    let active = true;
    let spriteProgress = 0;
    let pickupProgress = 0;
    const updateProgress = () => { if (active) setAssetProgress(Math.round((spriteProgress + pickupProgress) / 2)); };
    void Promise.all([
      preloadSprites((loaded, total) => { spriteProgress = loaded / total * 100; updateProgress(); }),
      preloadPickupAssets((loaded, total) => { pickupProgress = loaded / total * 100; updateProgress(); }),
    ]).then(() => { if (active) { setAssetProgress(100); setAssetsReady(true); } }).catch((error: unknown) => { if (active) setAssetError(error instanceof Error ? error.message : "Không tải được tài nguyên trận đấu."); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const element = arenaRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const width = Math.min(element.clientWidth, element.clientHeight * ratio);
      setArenaSize({ width, height: width / ratio });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ratio]);

  useEffect(() => {
    audioRef.current = new TankAudio();
    return () => { audioRef.current?.close(); audioRef.current = null; };
  }, []);

  const releaseControls = useCallback(() => {
    activeRef.current = false;
    audioRef.current?.setActive(false);
    setFocused(false);
    keysRef.current.clear();
    mouseRef.current = null;
    sendGuestInputRef.current?.();
  }, []);

  useEffect(() => {
    if (server && originalMode === "host" && view?.phase === "finished") matchEndRef.current?.();
  }, [server, originalMode, view?.phase]);

  const publishView = useCallback((next: TankMazeView) => {
    if (mode === "guest") audioRef.current?.observe(next, activeRef.current && !document.hidden && document.hasFocus());
    viewRef.current = next;
    if (mode === "guest") interpolationRef.current.push(next, performance.now(), playerId, echoDelay(transport, server));
    setView({ ...next, tanks: next.tanks.map((tank) => ({ ...tank })), scores: { ...next.scores } });
  }, [mode, playerId, server, transport]);

  useEffect(() => {
    interpolationRef.current.reset();
    lastInput.current = null;
    if (!assetsReady) return;
    const runtime = createGameRuntime({
      group: { game: "tank-maze", settings: roomRules },
      replaceable: true, publicView: true, onStale: setStale, codec: createMazeCodec(), rules: tankMazeRules, mode, transport, playerId, sessionId, matchId, players,
      settings: { ...roomRules, timedRounds: roomRules.roundSeconds > 0, seed }, random: Math.random, onView: publishView,
    });
    dispatchRef.current = runtime.dispatch;
    if (mode === "guest") {
      let frame = 0;
      const draw = (now: number) => {
        adjustQuality.current(now);
        drawCanvas(canvasRef.current, interpolationRef.current.sample(now, playerId, lastInput.current, roomRules) ?? viewRef.current, activeRef.current && !document.hidden);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
      return () => { runtime.dispose(); dispatchRef.current = null; cancelAnimationFrame(frame); };
    }

    const state = runtime.state!;
    viewRef.current = tankMazeRules.getPlayerView(state, playerId);

    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let broadcastAccumulator = 0;
    const controlled = mode === "local" ? players : players.filter(player => player.id === playerId);
    let needsRedraw = true;
    let matchEndNotified = false;
    const tick = (now: number) => {
      const elapsed = Math.min(.1, (now - previous) / 1000);
      previous = now;
      // Losing canvas focus releases inputs. Only local matches pause on blur.
      if (mode === "local" && !activeRef.current) {
        accumulator = 0;
        if (needsRedraw) drawCanvas(canvasRef.current, viewRef.current);
        needsRedraw = false;
        frame = requestAnimationFrame(tick);
        return;
      }
      adjustQuality.current(now);
      needsRedraw = true;
      accumulator += elapsed;
      broadcastAccumulator += elapsed;
      while (accumulator >= 1 / 60) {
        controlled.forEach((player, index) => {
          const tank = state.tanks.find((item) => item.playerId === player.id);
          runtime.dispatch(schemeInput(controls[index] ?? "wasd", keysRef.current, tank, mouseRef.current, ++sequenceRef.current, keyBindingsRef.current), player.id, now);
        });
        if (mode === "host" && state.phase === "round-end" && state.nextRoundIn <= 1 / 60 && roundPlayersRef.current) {
          const nextPlayers = roundPlayersRef.current();
          if (nextPlayers && setRoundPlayers(state, nextPlayers)) {
            runtime.setPlayers(nextPlayers);
          } else {
            // Wait for a replacement instead of repeatedly awarding a solo player.
            state.nextRoundIn = .1;
            accumulator -= 1 / 60;
            continue;
          }
        }
        runtime.step(1 / 60, now);
        if (mode === "host" && state.phase === "finished" && !matchEndNotified) {
          matchEndNotified = true;
          matchEndRef.current?.();
        }
        accumulator -= 1 / 60;
      }
      const nextView = tankMazeRules.getPlayerView(state, playerId);
      audioRef.current?.observe(nextView, activeRef.current && !document.hidden && document.hasFocus());
      viewRef.current = nextView;
      if (broadcastAccumulator >= 1 / 20) {
        runtime.publish();
        broadcastAccumulator = 0;
      }
      drawCanvas(canvasRef.current, viewRef.current, activeRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); runtime.dispose(); dispatchRef.current = null; };
  }, [assetsReady, controls, matchId, mode, playerId, players, publishView, seed, sessionId, transport, roomRules]);

  useEffect(() => {
    if (mode !== "guest" || !transport) return;
    const keys = (a: TankInput, b: TankInput) => a.forward !== b.forward || a.backward !== b.backward ||
      a.turnLeft !== b.turnLeft || a.turnRight !== b.turnRight || a.fire !== b.fire || a.skill !== b.skill;
    const due = createSendGate<TankInput>({ urgent: keys, changed: (a, b) => a.aimAngle !== b.aimAngle, keepAlive: 200 });
    const send = () => {
      if (!dispatchRef.current) return;
      const tank = interpolationRef.current.self() ?? viewRef.current?.tanks.find((item) => item.playerId === playerId);
      const input = schemeInput(controls[0] ?? "wasd", keysRef.current, tank, mouseRef.current, ++sequenceRef.current, keyBindingsRef.current);
      // The screen reacts to this input now, whether or not it is worth sending yet.
      lastInput.current = input;
      if (due(input, performance.now())) dispatchRef.current(input);
    };
    sendGuestInputRef.current = send;
    const timer = window.setInterval(send, controls[0] === "mouse" ? 33 : 100);
    return () => { window.clearInterval(timer); sendGuestInputRef.current = null; };
  }, [controls, matchId, mode, playerId, sessionId, transport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const quality = createRenderQuality();
    let scale = 1;
    const resize = () => {
      const rect = { width: wrapper.clientWidth, height: wrapper.clientHeight };
      const dpr = scale * Math.min(Math.max(devicePixelRatio, 1), navigator.hardwareConcurrency <= 4 ? 1.5 : 2);
      pixelRatios.set(canvas, dpr);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const context = canvas.getContext("2d");
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCanvas(canvas, viewRef.current);
    };
    adjustQuality.current = now => {
      const target = quality(now);
      if (target === scale) return;
      scale = target;
      resize();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(wrapper);
    resize();
    return () => {
      observer.disconnect();
      pixelRatios.delete(canvas);
      adjustQuality.current = () => { };
    };
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === "Escape" && focused && mode === "local") {
        canvasRef.current?.blur();
        releaseControls();
        return;
      }
      if (!focused || event.altKey || event.ctrlKey || event.metaKey) return;
      const bound = controls.some((scheme) => scheme !== "mouse" && Object.values(keyBindingsRef.current[scheme]).includes(event.code));
      if (!bound) return;
      event.preventDefault();
      if (event.repeat || keysRef.current.has(event.code)) return;
      keysRef.current.add(event.code);
      sendGuestInputRef.current?.();
    };
    const up = (event: KeyboardEvent) => { if (keysRef.current.delete(event.code)) sendGuestInputRef.current?.(); };
    const pointerUp = () => { if (updateMouseButtons(keysRef.current, 0)) sendGuestInputRef.current?.(); };
    const release = () => {
      keysRef.current.clear();
      mouseRef.current = null;
      sendGuestInputRef.current?.();
      audioRef.current?.setActive(false);
      if (mode === "local") releaseControls();
    };
    const visibility = () => { if (document.hidden) release(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerUp);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("pointerup", pointerUp); window.removeEventListener("pointercancel", pointerUp); window.removeEventListener("blur", release); document.removeEventListener("visibilitychange", visibility); };
  }, [controls, focused, mode, releaseControls]);

  const updateKeyBindings = (next: KeyBindings) => {
    keysRef.current.clear();
    keyBindingsRef.current = next;
    setKeyBindings(next);
    try { localStorage.setItem(KEY_BINDINGS_STORAGE, JSON.stringify(next)); } catch { /* Storage unavailable. */ }
  };

  const weaponIcons = { laser: Lightning, shotgun: Crosshair, gatling: ListBullets, homing: Rocket, frag: Bomb, mine: StarFour, deathray: Lightning, teleport: ArrowsOut, ricochet: Crosshair, cloaked: StarFour, nuclear: Bomb };
  const visiblePlayers = view?.tanks.map(({ playerId: id, name, seat }) => ({ id, name, seat })) ?? players;
  const usesMouse = controls.includes("mouse");
  const controlHelp = (mode === "local" ? players : players.filter((player) => player.id === playerId)).map((player, index) => ({ player, scheme: controlHelpFor(controls[index] ?? "wasd", keyBindings) }));
  const winner = visiblePlayers.find((player) => player.id === view?.result?.standings.find((item) => item.rank === 1)?.playerId);
  return (
    <section className="game-stage tank-stage" ref={stageRef}>
      {stale && <div className="snapshot-warning" role="status">Đang chờ dữ liệu từ chủ phòng…</div>}
      <header className="game-hud classic-scoreboard" aria-label="Tỉ số" aria-live="polite">
        {visiblePlayers.map((player) => {
          const tank = view?.tanks.find((item) => item.playerId === player.id);
          return <div className="classic-score" key={player.id} title={player.name}>
            <TankAvatar color={tankIdentity(player.seat).color} weapon={tank?.weapon} variant={tank?.character === "red" || tank?.character === "luffy" || tank?.character === "zoro" || tank?.character === "sanji" ? tank.character : tankIdentity(player.seat).variant} />
            <div><b>{player.name}</b><small>{tank?.weapon ? WEAPONS[tank.weapon].name + " · " + tank.ammo : "Đạn thường"}</small></div>
            {(!tank?.character || tank.character === "green" || tank.character === "red" || tank.character === "luffy" || tank.character === "zoro" || tank.character === "sanji") && (() => { const gear2 = tank?.character === "luffy"; const zoro = tank?.character === "zoro"; const sanji = tank?.character === "sanji"; const active = (tank?.skillTime ?? 0) > 0; const progress = active ? (tank?.skillTime ?? 0) / 6 : (tank?.skillCooldown ?? 0) / 20; const seconds = active ? Math.ceil(tank?.skillTime ?? 0) : tank?.skillCooldown ? Math.ceil(tank.skillCooldown) : ""; const name = gear2 ? "Gear 2" : zoro ? "Kiếm khí" : sanji ? "Quỷ cước" : "Tăng tốc đạn"; const description = gear2 ? "Tăng 55% tốc độ di chuyển và xoay · hiệu lực 6 giây" : zoro ? "Biến đổi đạn thường thành lưỡi kiếm trong 6s" : sanji ? "Đá lửa quét sạch đạn chạm phải · hiệu lực 6 giây" : "Tăng 65% tốc độ mọi loại đạn · hiệu lực 6 giây"; return <span className={`tank-skill ${active ? "is-active" : tank?.skillCooldown ? "is-cooling" : "is-ready"}`} style={{ "--skill-progress": `${Math.max(0, Math.min(1, progress)) * 100}%` } as CSSProperties} tabIndex={0} aria-label={`Skill ${name}`}><span className="tank-skill-ring"><Lightning size={19} weight="fill" />{seconds !== "" && <b className="tank-skill-time">{seconds}</b>}</span><span className="tank-skill-detail"><b>{name}<i>Hồi 20s</i></b><small>{description}</small></span></span>; })()}
            <strong aria-label={player.name + ": " + (view?.scores[player.id] ?? 0) + " điểm"}>{view?.scores[player.id] ?? 0}</strong>
          </div>;
        })}
      </header>
      <div className="arena-space" ref={arenaRef}><div className={`canvas-wrap ${focused ? "is-focused" : ""}`} ref={wrapperRef} style={arenaSize}>
        <canvas ref={canvasRef} tabIndex={0} aria-label="Khu vực chơi Bắn xe tăng" onFocus={() => { if (!assetsReady) { canvasRef.current?.blur(); return; } audioRef.current?.unlock(); activeRef.current = true; setFocused(true); setStarted(true); }} onBlur={releaseControls} onPointerMove={(event) => {
          const maze = viewRef.current?.maze;
          if (!maze || !usesMouse) return;
          if (updateMouseButtons(keysRef.current, event.buttons)) sendGuestInputRef.current?.();
          const rect = event.currentTarget.getBoundingClientRect();
          const scale = Math.min(rect.width / maze.width, rect.height / maze.height);
          mouseRef.current = { x: (event.clientX - rect.left - (rect.width - maze.width * scale) / 2) / scale, y: (event.clientY - rect.top - (rect.height - maze.height * scale) / 2) / scale };

        }} onContextMenu={(event) => event.preventDefault()} onPointerDown={(event) => { if (usesMouse && updateMouseButtons(keysRef.current, event.buttons)) sendGuestInputRef.current?.(); }} onPointerLeave={() => { mouseRef.current = null; keysRef.current.delete("Mouse0"); keysRef.current.delete("Mouse2"); sendGuestInputRef.current?.(); }} />
        {(!assetsReady || (!focused && !view?.result)) && <div className="focus-overlay"><div className="game-prompt">{!assetsReady ? <><h1>{assetError ? "Không tải được tài nguyên" : "Đang tải tài nguyên…"}</h1><p>{assetError || "Chuẩn bị tank và vật phẩm."}</p>{!assetError && <><progress max="100" value={assetProgress} aria-label="Tiến độ tải tài nguyên" /><strong>{assetProgress}%</strong></>}</> : <><h1>{mode === "local" ? started ? "Đã tạm dừng" : "Sẵn sàng chưa?" : "Vào trận Bắn xe tăng"}</h1><p>{mode === "local" ? "Chung bàn phím và chuột. Thắng mỗi vòng được 1 điểm, chơi bao lâu tùy bạn." : "Trận online vẫn tiếp tục khi bạn rời điều khiển."}</p><button className="button primary" onClick={() => canvasRef.current?.focus()}>{started ? "Tiếp tục chơi" : "Sẵn sàng, vào trận"}</button><span>{mode === "local" ? "Esc để tạm dừng" : `${controlHelp[0]?.scheme.move} để di chuyển · ${controlHelp[0]?.scheme.fire} để bắn`}</span></>}</div></div>}
        {view?.phase === "round-end" && !view.lasers?.length && (focused || mode !== "local") && <div className="round-overlay" role="status">Chuẩn bị vòng tiếp theo</div>}

        {view?.phase === "round-end" && !view.lasers?.length && (focused || mode !== "local") && <RoundNotice view={view} />}

        {view?.result && (
          <div className="result-overlay">
            <p>Trận đấu kết thúc</p>
            <h2>{winner?.name ?? "Không ai"} thắng!</h2>
            <button className="button primary" onClick={onExit}>Về sảnh</button>
          </div>
        )}
      </div>
      </div>
      <nav className="arena-toolbar" aria-label="Điều khiển trận">
        <span>Vòng {view?.round ?? 1}{roomRules.roundSeconds > 0 ? ` · ${Math.ceil(view?.roundTime ?? roomRules.roundSeconds)}s` : ""}{roomRules.winningScore > 0 ? ` · Đích ${roomRules.winningScore} điểm` : ""}</span>
        <button onClick={async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await stageRef.current?.requestFullscreen();
            setFullscreenError("");
          } catch { setFullscreenError("Trình duyệt không hỗ trợ toàn màn hình lúc này."); }
        }}><ArrowsOut size={20} /> Toàn màn hình</button>
        <button onClick={() => { releaseControls(); settingsRef.current?.showModal(); }}><Gear size={20} /> Cài đặt</button>
      </nav>
      {fullscreenError && <p role="status">{fullscreenError}</p>}
      <dialog className="game-settings" ref={settingsRef} onClose={() => canvasRef.current?.focus()}>
        <header><h2>Cài đặt trận</h2><button autoFocus onClick={() => settingsRef.current?.close()} aria-label="Đóng cài đặt">✕</button></header>
        <label>Âm thanh hiệu ứng <output>{volume}%</output><input type="range" min="0" max="100" value={volume} onChange={(event) => { const value = Number(event.target.value); setVolume(value); audioRef.current?.unlock(); audioRef.current?.setVolume(value / 100); }} /></label>
        <label>Nhạc nền <output>{musicVolume}%</output><input type="range" min="0" max="100" value={musicVolume} onChange={(event) => { const value = Number(event.target.value); setMusicVolume(value); audioRef.current?.unlock(); audioRef.current?.setMusicVolume(value / 100); }} /></label>
        <KeyBindingsEditor schemes={mode === "local" ? controls.slice(0, players.length) : controls} bindings={keyBindings} onChange={updateKeyBindings} />
        <details><summary>Hướng dẫn điều khiển & vũ khí</summary>
          {controlHelp.map(({ player, scheme }) => <p key={player.id}><b>{player.name}</b>: <kbd>{scheme.move}</kbd> di chuyển · <kbd>{scheme.fire}</kbd> bắn · <kbd>{scheme.skill}</kbd> skill</p>)}
          <p>Lái xe qua hộp để nhặt vũ khí. Hết đạn, nòng xe trở về đạn thường.</p>
          {Object.entries(WEAPONS).filter(([kind]) => kind !== "deathray").map(([kind, weapon]) => { const Icon = weaponIcons[kind as keyof typeof weaponIcons]; return <p key={kind}><Icon size={18} /> <b>{weapon.name}</b> — {weapon.description}</p>; })}
        </details>
        <p>{mode === "local" ? "Trận local tạm dừng khi mở cài đặt." : "Trận online vẫn tiếp tục khi mở cài đặt."}</p>
        <button className="button primary full" onClick={() => settingsRef.current?.close()}>Tiếp tục chơi</button>
        <button className="button secondary full" onClick={onExit}>Rời trận</button>
      </dialog>
    </section>
  );
}
