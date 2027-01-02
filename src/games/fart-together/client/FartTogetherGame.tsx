"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { List } from "@phosphor-icons/react";
import type { GameViewProps } from "@/core/game/client";
import { createRenderQuality } from "@/core/game/render-quality";
import { createGameRuntime, matchRole } from "@/core/game/runtime";
import { createSendGate } from "@/core/netcode/send-gate";
import { getCourse } from "../logic/maps";
import { FINISH_PROGRESS } from "../logic/physics";
import { fartTogetherRules } from "../logic/rules";
import { parseRoomRules } from "../logic/settings";
import type { FartTogetherView, PlayerInput } from "../logic/types";
import { FartAudio } from "./audio/synth";
import type { FartTogetherOptions } from "./components/ControlOptions";
import { Hud } from "./components/Hud";
import { PauseMenu } from "./components/PauseMenu";
import { ResultOverlay } from "./components/ResultOverlay";
import hudStyles from "./components/hud.module.css";
import { isBoundCode, readPlayerInput, type ControlScheme, type TouchInputState } from "./controls/input";
import { createRaftInterpolator } from "./netcode/snapshot-interpolation";
import type { CameraPreset } from "./rendering/chase-camera";
import { createFartTogether3DRenderer, type FartTogether3DRenderer } from "./rendering/renderer";

export default function FartTogetherGame({
  mode: originalMode,
  players,
  playerId,
  sessionId,
  matchId,
  seed,
  transport,
  options,
  rulesConfig,
  onMatchEnd,
  onNextRound,
  onExit,
}: GameViewProps<FartTogetherOptions>) {
  const { remote } = matchRole("fart-together", originalMode, players.length);
  const mode = remote ? "guest" : originalMode;
  const roomRules = useMemo(() => parseRoomRules(rulesConfig), [rulesConfig]);
  const course = useMemo(() => getCourse(roomRules.course), [roomRules.course]);

  const controls = useMemo<ControlScheme[]>(
    () => (mode === "local" ? options.local : [options.online]),
    [mode, options],
  );
  const allowBothSingle = mode !== "local" || players.length === 1;

  const [localRun, setLocalRun] = useState(0);
  const effectiveMatchId = mode === "local" ? `${matchId}-${localRun}` : matchId;

  const stageRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const renderer3DRef = useRef<FartTogether3DRenderer | null>(null);
  const adjustQualityRef = useRef<(now: number) => void>(() => {});
  const dispatchRef = useRef<((action: PlayerInput, id?: string, now?: number) => void) | null>(null);
  const sendGuestInputRef = useRef<(() => void) | null>(null);
  const interpolatorRef = useRef(createRaftInterpolator());
  const viewRef = useRef<FartTogetherView | null>(null);
  const keysRef = useRef(new Set<string>());
  const touchRef = useRef<TouchInputState>({ move: 0, fart: false, slap: false });
  const seqRef = useRef(0);
  const menuOpenRef = useRef(false);
  const cameraPresetRef = useRef<CameraPreset>("chase");
  const audioRef = useRef<FartAudio | null>(null);
  const matchEndRef = useRef(onMatchEnd);
  useEffect(() => {
    matchEndRef.current = onMatchEnd;
  }, [onMatchEnd]);

  const [view, setView] = useState<FartTogetherView | null>(null);
  const [stale, setStale] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("chase");
  const [fullscreen, setFullscreen] = useState(false);
  const [volume, setVolume] = useState(80);
  const [muted, setMuted] = useState(false);
  const [rematching, setRematching] = useState(false);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    const syncFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFs);
    return () => document.removeEventListener("fullscreenchange", syncFs);
  }, []);

  useEffect(() => {
    audioRef.current = new FartAudio();
    return () => {
      audioRef.current?.close();
      audioRef.current = null;
    };
  }, []);

  const clearInputs = useCallback(() => {
    keysRef.current.clear();
    touchRef.current = { move: 0, fart: false, slap: false };
    audioRef.current?.stopAllSustained();
    sendGuestInputRef.current?.();
  }, []);

  const openMenu = useCallback(() => {
    clearInputs();
    menuOpenRef.current = true;
    setMenuOpen(true);
  }, [clearInputs]);

  const closeMenu = useCallback(() => {
    menuOpenRef.current = false;
    setMenuOpen(false);
    glCanvasRef.current?.focus();
  }, []);

  const toggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch {
      /* Fullscreen not permitted. */
    }
  }, []);

  // Initialize Three.js 3D renderer + adaptive quality + ResizeObserver
  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const viewport = viewportRef.current;
    if (!glCanvas || !overlayCanvas || !viewport) return;

    const r3d = createFartTogether3DRenderer(glCanvas, overlayCanvas, roomRules.course);
    renderer3DRef.current = r3d;
    const quality = createRenderQuality();
    adjustQualityRef.current = (now) => r3d.setPixelScale(quality(now));

    const observer = new ResizeObserver(() => r3d.resize());
    observer.observe(viewport);
    glCanvas.focus();

    return () => {
      observer.disconnect();
      adjustQualityRef.current = () => {};
      r3d.dispose();
      renderer3DRef.current = null;
    };
  }, [roomRules.course]);

  const publishView = useCallback(
    (next: FartTogetherView) => {
      if (mode === "guest") {
        audioRef.current?.observe(next, !document.hidden);
        interpolatorRef.current.push(next, performance.now());
      }
      viewRef.current = next;
      setView(next);
    },
    [mode],
  );

  // Authoritative simulation / 3D render loop
  useEffect(() => {
    interpolatorRef.current.reset();
    const runtime = createGameRuntime({
      replaceable: true,
      publicView: true,
      onStale: setStale,
      rules: fartTogetherRules,
      mode,
      transport,
      playerId,
      sessionId,
      matchId: effectiveMatchId,
      players,
      settings: { ...roomRules, seed },
      random: Math.random,
      onView: publishView,
    });
    dispatchRef.current = runtime.dispatch;

    if (mode === "guest") {
      let frame = 0;
      const draw = (now: number) => {
        adjustQualityRef.current(now);
        const sampled = interpolatorRef.current.sample(now) ?? viewRef.current;
        if (sampled) {
          renderer3DRef.current?.render(sampled, playerId, cameraPresetRef.current, !document.hidden);
        }
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
      return () => {
        cancelAnimationFrame(frame);
        runtime.dispose();
        dispatchRef.current = null;
      };
    }

    const state = runtime.state!;
    viewRef.current = fartTogetherRules.getPlayerView(state, playerId);
    setView(viewRef.current);

    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let broadcastAcc = 0;
    let hudAcc = 0;
    let matchEndNotified = false;
    const controlled = mode === "local" ? players : players.filter((p) => p.id === playerId);

    const tick = (now: number) => {
      const elapsed = Math.min(0.1, (now - previous) / 1000);
      previous = now;

      // Local match pauses ONLY when ESC menu is open
      if (mode === "local" && menuOpenRef.current && state.phase !== "finished") {
        accumulator = 0;
        audioRef.current?.stopAllSustained();
        if (viewRef.current) {
          renderer3DRef.current?.render(viewRef.current, playerId, cameraPresetRef.current, false);
        }
        frame = requestAnimationFrame(tick);
        return;
      }

      adjustQualityRef.current(now);
      accumulator += elapsed;
      broadcastAcc += elapsed;
      hudAcc += elapsed;

      while (accumulator >= 1 / 60) {
        controlled.forEach((player, idx) => {
          const scheme = controls[idx] ?? "wasd";
          const touch = idx === 0 ? touchRef.current : undefined;
          const input = readPlayerInput(scheme, keysRef.current, ++seqRef.current, touch, allowBothSingle);
          runtime.dispatch(input, player.id, now);
        });

        runtime.step(1 / 60, now);

        if (mode === "host" && state.phase === "finished" && !matchEndNotified) {
          matchEndNotified = true;
          matchEndRef.current?.();
        }
        accumulator -= 1 / 60;
      }

      const nextView = fartTogetherRules.getPlayerView(state, playerId);
      audioRef.current?.observe(nextView, !document.hidden);
      viewRef.current = nextView;

      if (mode === "host" && broadcastAcc >= 1 / 20) {
        runtime.publish();
        broadcastAcc = 0;
      } else if (mode === "local" && hudAcc >= 1 / 15) {
        setView(nextView);
        hudAcc = 0;
      }

      renderer3DRef.current?.render(nextView, playerId, cameraPresetRef.current, !document.hidden);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      runtime.dispose();
      dispatchRef.current = null;
    };
  }, [allowBothSingle, controls, effectiveMatchId, mode, playerId, players, publishView, roomRules, seed, sessionId, transport]);

  // Guest input transmission via shared `@/core/netcode/send-gate`
  useEffect(() => {
    if (mode !== "guest" || !transport) return;
    const due = createSendGate<PlayerInput>({
      urgent: (a, b) => a.move !== b.move || a.fart !== b.fart || a.slap !== b.slap,
      changed: (a, b) => a.move !== b.move || a.fart !== b.fart || a.slap !== b.slap,
      minGap: 25,
      keepAlive: 140,
    });
    const send = () => {
      if (!dispatchRef.current) return;
      const input = readPlayerInput(controls[0] ?? "wasd", keysRef.current, ++seqRef.current, touchRef.current, true);
      if (due(input, performance.now())) dispatchRef.current(input);
    };
    sendGuestInputRef.current = send;
    const timer = window.setInterval(send, 40);
    return () => {
      window.clearInterval(timer);
      sendGuestInputRef.current = null;
    };
  }, [controls, mode, transport]);

  // Keyboard listeners: ESC toggles PauseMenu; C toggles camera; M toggles mute
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        if (menuOpenRef.current) closeMenu();
        else openMenu();
        return;
      }
      if (menuOpenRef.current || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "KeyC" && !event.repeat) {
        setCameraPreset((prev) => (prev === "chase" ? "high" : "chase"));
        return;
      }
      if (event.code === "KeyM" && !event.repeat) {
        toggleMute();
        return;
      }
      if (!isBoundCode(controls, event.code, allowBothSingle)) return;
      event.preventDefault();
      audioRef.current?.unlock();
      if (event.repeat || keysRef.current.has(event.code)) return;
      keysRef.current.add(event.code);
      sendGuestInputRef.current?.();
    };
    const up = (event: KeyboardEvent) => {
      if (keysRef.current.delete(event.code)) sendGuestInputRef.current?.();
    };
    const blur = () => clearInputs();
    const visibility = () => {
      if (document.hidden) clearInputs();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [allowBothSingle, clearInputs, closeMenu, controls, openMenu, toggleMute]);

  const handleRematch = async () => {
    closeMenu();
    audioRef.current?.stopAllSustained();
    if (mode === "local") {
      setLocalRun((n) => n + 1);
      glCanvasRef.current?.focus();
      return;
    }
    if (!onNextRound || rematching) return;
    setRematching(true);
    try {
      await onNextRound();
    } finally {
      setRematching(false);
    }
  };

  const setTouch = (patch: Partial<TouchInputState>) => {
    audioRef.current?.unlock();
    touchRef.current = { ...touchRef.current, ...patch };
    sendGuestInputRef.current?.();
  };

  const controlledPlayers = mode === "local" ? players : players.filter((p) => p.id === playerId);
  const canRematch = mode === "local" || (originalMode === "host" && Boolean(onNextRound));
  const finished = view?.phase === "finished";

  return (
    <section className={hudStyles.stage} ref={stageRef}>
      {stale && (
        <div className="snapshot-warning" role="status">
          Đang chờ dữ liệu từ chủ phòng…
        </div>
      )}

      <div
        className={hudStyles.viewport}
        ref={viewportRef}
        onPointerDown={() => {
          audioRef.current?.unlock();
          if (!menuOpen && !finished) glCanvasRef.current?.focus();
        }}
      >
        <canvas ref={glCanvasRef} className={hudStyles.glCanvas} tabIndex={0} aria-label="Bản đồ 3D Fart Together" />
        <canvas ref={overlayCanvasRef} className={hudStyles.overlayCanvas} aria-hidden="true" />

        {view && !finished && <Hud view={view} course={course} localPlayerId={playerId} />}

        {/* Single whisper-subtle ESC trigger (guide, camera, sound & exit live cleanly inside PauseMenu) */}
        {!menuOpen && !finished && (
          <button
            type="button"
            className={hudStyles.escTrigger}
            title="Menu & Hướng dẫn (ESC)"
            aria-label="Mở menu và hướng dẫn"
            onClick={openMenu}
          >
            <List size={15} weight="bold" /> ESC
          </button>
        )}

        {view?.phase === "countdown" && !menuOpen && (
          <div className={hudStyles.countdown} role="status">
            {Math.max(1, Math.ceil(view.countdown))}
          </div>
        )}

        {view?.phase === "respawning" && !menuOpen && (
          <div className={hudStyles.respawnPill} role="status">
            {view.difficulty === "nightmare" ? "Vạch xuất phát…" : "Checkpoint…"}
          </div>
        )}

        {menuOpen && !finished && (
          <PauseMenu
            courseName={course.name}
            statusSummary={
              view
                ? [
                    `Chặng ${view.checkpointIndex}/${view.checkpointTotal}`,
                    `${Math.min(100, Math.round((view.progress / FINISH_PROGRESS) * 100))}%`,
                    `Độ bền ${view.raft.hp}/${view.raft.maxHp}`,
                    ...(view.syncCount > 0 ? [`Đồng nhịp ×${view.syncCount}`] : []),
                  ]
                : undefined
            }
            volume={volume}
            muted={muted}
            cameraPreset={cameraPreset}
            fullscreen={fullscreen}
            onVolumeChange={(v) => {
              setVolume(v);
              setMuted(v === 0);
              audioRef.current?.unlock();
              audioRef.current?.setMuted(v === 0);
              audioRef.current?.setVolume(v / 100);
            }}
            onToggleMute={toggleMute}
            onCameraPresetChange={setCameraPreset}
            onToggleFullscreen={() => void toggleFullscreen()}
            schemes={controls}
            playerNames={controlledPlayers.map((p) => p.name)}
            slapEnabled={roomRules.slapEnabled}
            isLocal={mode === "local"}
            canRematch={canRematch}
            rematching={rematching}
            onResume={closeMenu}
            onRematch={() => void handleRematch()}
            onExit={onExit}
          />
        )}

        {finished && view && (
          <ResultOverlay
            view={view}
            localPlayerId={playerId}
            canRematch={canRematch}
            rematching={rematching}
            onRematch={() => void handleRematch()}
            onExit={onExit}
          />
        )}

        {/* Mobile/tablet touch controls */}
        {!menuOpen && !finished && (
          <div className={hudStyles.touchBar} aria-label="Nút điều khiển cảm ứng">
            <div className={hudStyles.touchGroup}>
              <button
                type="button"
                className={hudStyles.touchBtn}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setTouch({ move: 1 });
                }}
                onPointerUp={() => setTouch({ move: 0 })}
                onPointerCancel={() => setTouch({ move: 0 })}
                onPointerLeave={() => setTouch({ move: 0 })}
              >
                ↺
              </button>
              <button
                type="button"
                className={hudStyles.touchBtn}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setTouch({ move: -1 });
                }}
                onPointerUp={() => setTouch({ move: 0 })}
                onPointerCancel={() => setTouch({ move: 0 })}
                onPointerLeave={() => setTouch({ move: 0 })}
              >
                ↻
              </button>
            </div>
            <div className={hudStyles.touchGroup}>
              {roomRules.slapEnabled && (
                <button
                  type="button"
                  className={`${hudStyles.touchBtn} ${hudStyles.touchSlap}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setTouch({ slap: true });
                  }}
                  onPointerUp={() => setTouch({ slap: false })}
                  onPointerCancel={() => setTouch({ slap: false })}
                >
                  Tát
                </button>
              )}
              <button
                type="button"
                className={`${hudStyles.touchBtn} ${hudStyles.touchFart}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setTouch({ fart: true });
                }}
                onPointerUp={() => setTouch({ fart: false })}
                onPointerCancel={() => setTouch({ fart: false })}
                onPointerLeave={() => setTouch({ fart: false })}
              >
                XÌ HƠI
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
