"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { initPhysics } from "../logic/physics";
import { disposeState, latDatRules, removeRacer, view as viewOf, type Settings, type State, type View } from "../logic/rules";
import type { Action, InputAction } from "../logic/actions";
import { cloudIsle } from "../logic/levels/cloud-isle";
import { PART_INDEX } from "../logic/ragdoll/anatomy";
import { readBody } from "../logic/snapshot";
import { createRenderer } from "./rendering/renderer";
import { loadQuality, saveQuality, type Quality } from "./rendering/quality";
import { loadModels } from "./rendering/assets/models";
import { snapshotBuffer } from "./rendering/interpolation";
import { mouseLook } from "./controls/mouse-look";
import { keyboard } from "./controls/keyboard";
import { inputSender } from "./controls/input-sender";
import { createSfx } from "./audio/sfx";
import PauseMenu from "./components/PauseMenu";
import PerfOverlay, { type FrameStats } from "./components/PerfOverlay";
import FinishScreen, { type Finisher } from "./components/FinishScreen";
import type { LatDatOptions } from "./options";
import styles from "./game.module.css";
import menu from "./components/menu.module.css";

const STEP = 1 / 60;
const PUBLISH_MS = 50;

type Hud = { phase: View["phase"]; endedAt: number | null; racers: Finisher[] };
type Runtime = ReturnType<typeof createGameRuntime<State, Action, View, Settings>>;
type Renderer = ReturnType<typeof createRenderer>;

export default function LatDatGame({ mode, players, playerId, sessionId, matchId, transport, options, onExit, onNextRound, onMatchEnd, getConnectedPlayers }: GameViewProps<LatDatOptions>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ resume(): void; respawn(): void; setQuality(q: Quality): void; stats(): FrameStats } | null>(null);
  const hostHooks = useRef({ onMatchEnd, getConnectedPlayers });
  useEffect(() => { hostHooks.current = { onMatchEnd, getConnectedPlayers }; }, [onMatchEnd, getConnectedPlayers]);
  const [round, setRound] = useState(0);
  const [locked, setLocked] = useState(false);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [quality, setQuality] = useState<Quality>("medium");
  const [perf, setPerf] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let disposed = false;
    let raf = 0;
    let runtime: Runtime | null = null;
    const sfx = createSfx();
    const mouse = mouseLook(canvas, (on) => { setLocked(on); if (on) setStarted(true); });
    const keys = keyboard();
    // Made in `boot`, once the models have loaded.
    let renderer: Renderer | null = null;
    const observer = new ResizeObserver(() => renderer?.resize());
    const buffer = snapshotBuffer();
    const send = inputSender((action) => runtime?.dispatch(action));
    const say = (text: string) => setToast({ text, key: performance.now() });

    controls.current = {
      resume: () => { sfx.unlock(); mouse.lock(); },
      respawn: () => runtime?.dispatch({ type: "respawn" }),
      setQuality: (q) => { renderer?.setQuality(q); saveQuality(q); setQuality(q); },
      stats: () => (renderer ? { ...renderer.stats, quality: renderer.quality } : { fps: 0, calls: 0, triangles: 0, quality: loadQuality() }),
    };

    // Feedback for the local player, derived from consecutive views.
    const seen = { checkpoint: 0, grip: [false, false], falls: 0, fin: false, y: 0, vy: 0, hud: "" };
    function react(view: View, dt: number) {
      const me = view.racers.find((r) => r.id === playerId);
      if (!me) return;
      if (view.checkpoint > seen.checkpoint) { sfx.checkpoint(); say("Đã cắm cờ — rơi sẽ quay về đây"); }
      seen.checkpoint = view.checkpoint;
      me.grip.forEach((on, i) => { if (on !== seen.grip[i]) (on ? sfx.grab : sfx.release)(); });
      seen.grip = [...me.grip];
      if (me.falls > seen.falls) say("Ối! Quay lại cờ gần nhất");
      seen.falls = me.falls;
      if (me.fin !== null && !seen.fin) sfx.finish();
      seen.fin = me.fin !== null;
      const y = readBody(me.b, PART_INDEX.pelvis).y;
      const vy = dt > 0 ? (y - seen.y) / dt : 0;
      if (seen.vy < -5.5 && vy > -1) sfx.thud(-seen.vy);
      seen.y = y;
      seen.vy = vy;
    }

    function publishHud(view: View) {
      const next: Hud = { phase: view.phase, endedAt: view.endedAt, racers: view.racers.map(({ id, name, fin, falls }) => ({ id, name, fin, falls })) };
      const key = JSON.stringify(next);
      if (key !== seen.hud) { seen.hud = key; setHud(next); }
    }

    async function boot() {
      // Models never fail (they fall back to shapes drawn in code); physics may.
      const models = loadModels(cloudIsle, (done) => { if (!disposed) setProgress(done); });
      try {
        if (mode !== "guest") await initPhysics();
      } catch {
        if (!disposed) setError("Không tải được bộ mô phỏng vật lý trên trình duyệt này.");
        return;
      }
      const loaded = await models;
      if (disposed) return;
      const view3d = createRenderer(canvas, cloudIsle, loaded, loadQuality());
      renderer = view3d;
      setQuality(view3d.quality);
      observer.observe(canvas);
      view3d.resize();
      runtime = createGameRuntime<State, Action, View, Settings>({
        rules: latDatRules, mode, players, playerId, sessionId, transport,
        matchId: mode === "local" ? `${matchId}:${round}` : matchId,
        settings: {}, random: Math.random, publicView: true, replaceable: true,
        onView: (v) => buffer.push(v, performance.now()),
      });
      runtime.dispatch({ type: "look", look: options.look });
      setLoading(false);

      let last = performance.now();
      let acc = 0;
      let published = 0;
      let roster = 0;
      let lookSent = 0;
      let ended = false;
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const k = keys.read();
        const m = mouse.state;
        const action: InputAction = {
          type: "input", yaw: m.yaw, pitch: m.pitch, l: m.left, r: m.right,
          mx: m.locked ? k.mx : 0, mz: m.locked ? k.mz : 0, j: m.locked && k.jump,
        };
        let view: View | null;
        if (mode === "guest") {
          send(action, now);
          view = buffer.sample(now);
          // The host may still be loading physics when we join; repeat our look until it shows up.
          const mine = buffer.latest()?.racers.find((r) => r.id === playerId);
          if (mine && JSON.stringify(mine.look) !== JSON.stringify(options.look) && now - lookSent > 1500) {
            runtime!.dispatch({ type: "look", look: options.look });
            lookSent = now;
          }
        } else {
          runtime!.dispatch(action);
          acc += dt;
          let steps = 0;
          while (acc >= STEP && steps < 4) { runtime!.step(STEP, now); acc -= STEP; steps++; }
          if (steps === 4) acc = 0;
          const state = runtime!.state!;
          if (mode === "host") {
            if (now - published > PUBLISH_MS) { runtime!.publish(); published = now; }
            if (now - roster > 1000) {
              roster = now;
              const connected = hostHooks.current.getConnectedPlayers?.();
              if (connected) {
                const ids = new Set(connected.map((p) => p.id));
                for (const racer of [...state.racers]) if (!ids.has(racer.id)) removeRacer(state, racer.id);
              }
            }
            if (state.endedAt !== null && !ended) { ended = true; hostHooks.current.onMatchEnd?.(); }
          }
          view = viewOf(state);
        }
        view3d.render(view, playerId, m, dt);
        if (view) { react(view, dt); publishHud(view); }
      };
      raf = requestAnimationFrame(frame);
    }
    void boot();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      const state = runtime?.state;
      runtime?.dispose();
      if (state) disposeState(state);
      renderer?.dispose();
      mouse.dispose();
      keys.dispose();
      sfx.dispose();
      controls.current = null;
    };
  }, [mode, players, playerId, sessionId, matchId, transport, options.look, round]);

  useEffect(() => {
    const toggle = (e: KeyboardEvent) => { if (e.code === "F3") { e.preventDefault(); setPerf((on) => !on); } };
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, []);
  const readStats = useCallback(() => controls.current?.stats() ?? null, []);

  const done = hud?.phase === "done";
  useEffect(() => { if (done && document.pointerLockElement) document.exitPointerLock(); }, [done]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const replay = mode === "local" ? () => { setStarted(false); setHud(null); setLoading(true); setProgress(0); setRound((r) => r + 1); }
    : mode === "host" && onNextRound ? () => { void onNextRound(); } : undefined;

  return (
    <div className={styles.shell}>
      <canvas ref={canvasRef} className={styles.canvas} onClick={() => !locked && !done && controls.current?.resume()} />
      {!locked && !done && !loading && !error && (
        <PauseMenu first={!started} quality={quality} onQuality={(q) => controls.current?.setQuality(q)}
          onResume={() => controls.current?.resume()} onRespawn={() => controls.current?.respawn()} onExit={onExit} />
      )}
      {done && hud && (
        <FinishScreen racers={hud.racers} total={hud.endedAt ?? 0} selfId={playerId} onReplay={replay} waiting={mode === "guest"} onExit={onExit} />
      )}
      {(loading || error) && (
        <div className={`${menu.overlay} ${menu.loading}`}>
          <div className={menu.main}>
            <p className={menu.kicker}>Lật Đật</p>
            <h2 className={menu.title}>Đảo Mây</h2>
            {error ? (
              <>
                <p className={menu.lead}>{error}</p>
                <nav className={menu.options}>
                  <button className={menu.option} data-main="true" type="button" onClick={onExit}>Thoát</button>
                </nav>
              </>
            ) : (
              <>
                <p className={menu.lead}>Đang dựng đảo…</p>
                <div className={menu.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                  <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {toast && locked && <div key={toast.key} className={styles.toast}>{toast.text}</div>}
      {locked && <div className={styles.crosshair} aria-hidden="true" />}
      {perf && <PerfOverlay read={readStats} />}
    </div>
  );
}
