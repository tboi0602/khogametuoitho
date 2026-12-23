"use client";
import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { usesPairServer } from "@/core/network/pair-runtime";
import { rules, reconcile, type View } from "../logic/rules";
import { mapInfo } from "../logic/maps/catalog";
import { settings } from "../logic/settings";
import { paintReceiver } from "./painting/paint-channel";
import { controls, type Status } from "./controls/input";
import { stage, type LoadProgress } from "./rendering/renderer";
import {
  qualityPreference,
  saveQualityMode,
  type QualityMode,
  type QualityTier,
} from "./rendering/quality/tiers";
import { guestFrames, interpolateView } from "./rendering/motion-frames";
import Hud from "./components/Hud";
import { LoadingOverlay } from "./components/LoadingOverlay";
import styles from "./game.module.css";
import { createEndSession } from "./end-session";

const rounds = new Map<string, number>();
export default function Game(props: GameViewProps<unknown>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const brushRing = useRef<HTMLSpanElement>(null);
  const input = useRef<ReturnType<typeof controls> | null>(null);
  const stageRef = useRef<ReturnType<typeof stage> | null>(null);
  const pausedRef = useRef(true);
  const [qualityMode, setQualityMode] = useState<QualityMode>(qualityPreference);
  const [qualityTier, setQualityTier] = useState<QualityTier>("medium");
  const [loadState, setLoadState] = useState<LoadProgress>({
    percent: 0,
    label: "Đang khởi tạo WebGL…",
    ready: false,
  });
  const [frame, setFrame] = useState<{ v: View; ui: Status } | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { mode, playerId: id, matchId } = props;
  const activeMap = mapInfo(settings(props.rulesConfig).map);

  useEffect(() => {
    const initial = latest.current;
    const mapId = settings(initial.rulesConfig).map;
    pausedRef.current = true;

    let scene: ReturnType<typeof stage>;
    try {
      scene = stage(canvas.current!, mapId);
      stageRef.current = scene;
      setQualityTier(scene.qualityTier());
    } catch {
      const timer = setTimeout(
        () => setError("Không khởi tạo được WebGL 2. Hãy bật tăng tốc đồ họa."),
        0,
      );
      return () => clearTimeout(timer);
    }

    let cancelled = false;
    void scene
      .warmup((progress) => {
        if (cancelled) return;
        setLoadState(progress);
        if (progress.ready) pausedRef.current = false;
      })
      .catch(() => {
        if (cancelled) return;
        pausedRef.current = false;
        setLoadState({ percent: 100, label: "Sẵn sàng", ready: true });
      });

    let v: View | undefined,
      anim = 0;
    const receiver = paintReceiver();
    const skins = receiver.skins;
    let receipt: ReturnType<typeof receiver.receive> | undefined;
    const control = controls(canvas.current!, id, scene, (a) =>
      runtime.dispatch(a),
    );
    input.current = control;
    const ring = brushRing.current!;
    let guests = guestFrames();
    let previous: View | undefined, current: View | undefined;
    const isRemote =
      mode === "guest" ||
      (mode !== "local" &&
        usesPairServer("tron-trong-tranh", initial.players.length));
    const runtime = createGameRuntime({
      ...initial,
      group: {
        game: "tron-trong-tranh",
        settings: settings(initial.rulesConfig),
      },
      settings: {
        ...settings(initial.rulesConfig),
        round:
          rounds.get(initial.sessionId) ??
          initial.seed % initial.players.length,
      },
      rules,
      random: Math.random,
      replaceable: true,
      onView(next) {
        if (v && next.matchId !== v.matchId) {
          receiver.reset();
          guests = guestFrames();
          previous = undefined;
          current = undefined;
        }
        if (isRemote) guests.push(next, performance.now());
        v = next;
        control.update(next);
        if (next.phase === "portal") {
          const seekerSkins = next.seekers.map(
            (sid) => [sid, skins.get(sid)] as const,
          );
          receiver.reset();
          for (const [sid, skin] of seekerSkins)
            if (skin) skins.set(sid, skin);
        }
        const patch = next.preview ?? next.update;
        receipt = patch
          ? receiver.receive(patch)
          : receiver.recover(next.phase === "lobby" ? next.lobby : next.dolls);
        for (const doll of next.dolls)
          if (!skins.has(doll.id)) skins.set(doll.id, doll.skin);
      },
    });
    const endSession = createEndSession({
      players: () => latest.current.getConnectedPlayers?.() ?? initial.players,
      openLounge: () => latest.current.onOpenLounge?.(),
      nextRound: () => {
        rounds.set(initial.sessionId, (runtime.state?.config.round ?? 0) + 1);
        return (
          latest.current.onNextRound?.(runtime.restart) ??
          Promise.resolve(false)
        );
      },
      onError: setError,
    });
    let last = performance.now(),
      acc = 0,
      net = 0,
      hud = 0,
      lastPoseMenu = false,
      lastPainting = false;
    function loop(now: number) {
      const paused = pausedRef.current;
      if (paused) {
        // Hold simulation & countdown timer paused while map/GLB/PBR/shaders finish loading
        last = now;
        acc = 0;
        if (now >= net) {
          net = now + 100;
          runtime.publish();
          if (receipt) {
            runtime.dispatch(receipt);
            receipt = undefined;
          }
        }
        anim = requestAnimationFrame(loop);
        return;
      }

      acc += Math.min(0.25, (now - last) / 1000);
      last = now;
      if (runtime.state && acc >= 1 / 60) control.poll(now);
      while (acc >= 1 / 60) {
        runtime.step(1 / 60, now);
        if (runtime.state) {
          previous = current;
          current = rules.getPlayerView(runtime.state, id);
        }
        acc -= 1 / 60;
      }
      if (now >= net) {
        net = now + 50;
        if (
          mode === "host" &&
          runtime.state &&
          latest.current.getConnectedPlayers
        )
          reconcile(runtime.state, latest.current.getConnectedPlayers());
        runtime.publish();
        if (!runtime.state) control.poll(now);
        if (receipt) {
          runtime.dispatch(receipt);
          receipt = undefined;
        }
        if (mode === "host" && v) endSession.update(v);
      }
      if (v) {
        if (
          control.ink.seq &&
          (v.phase === "lobby" ||
            v.phase === "hide" ||
            (v.phase === "seek" &&
              !v.seekers.includes(id) &&
              !v.dolls.find((d) => d.id === id)?.caught))
        )
          skins.set(id, control.ink.skin);
        const nextUi = control.status();
        const uiToggled =
          nextUi.poseMenu !== lastPoseMenu ||
          nextUi.painting !== lastPainting;
        lastPoseMenu = nextUi.poseMenu;
        lastPainting = nextUi.painting;
        if (uiToggled || now >= hud) {
          setFrame({ v, ui: nextUi });
          hud = now + (control.look.painting || nextUi.poseMenu ? 32 : 140);
        }
        if (v.phase !== "sync") {
          const display =
            current && current.phase === v.phase
              ? interpolateView(previous, current, acc * 60)
              : (guests.read(now) ?? v);
          control.footsteps(display);
          scene.draw(display, id, skins, control.look);
        }
        const preview = control.brushPreview();
        if (preview) {
          ring.style.width = preview.diameter + "px";
          ring.style.transform =
            "translate3d(" +
            preview.x +
            "px," +
            preview.y +
            "px,0) translate(-50%,-50%)";
          ring.hidden = false;
        } else if (!ring.hidden) ring.hidden = true;
      }
      anim = requestAnimationFrame(loop);
    }
    anim = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      pausedRef.current = true;
      cancelAnimationFrame(anim);
      endSession.dispose();
      runtime.dispose();
      ring.hidden = true;
      control.dispose();
      scene.dispose();
      stageRef.current = null;
      input.current = null;
    };
  }, [round, id, matchId, mode, activeMap.value]);
  const openLounge = () => {
    if (mode === "local") {
      setError("");
      setFrame(null);
      setLoadState({
        percent: 0,
        label: "Đang khởi tạo cảnh 3D…",
        ready: false,
      });
      setRound((r) => r + 1);
    } else if (props.onOpenLounge) props.onOpenLounge();
    else input.current?.command("lounge");
  };
  return (
    <main className={styles.game}>
      <canvas ref={canvas} aria-label="Bản đồ trốn tìm 3D" />
      <span
        ref={brushRing}
        className={styles.brushRing}
        aria-hidden="true"
        hidden
      />
      {!error && !loadState.ready && (
        <LoadingOverlay
          progress={loadState}
          mapName={activeMap.label}
          tier={qualityTier}
        />
      )}
      {error ? (
        <div className={styles.modal}>
          {error}
          {(mode === "local" ||
            props.onOpenLounge ||
            frame?.v.phase === "end") && (
            <button onClick={openLounge}>Về sảnh</button>
          )}
          <button onClick={props.onExit}>Rời phòng</button>
        </div>
      ) : frame ? (
        <Hud
          {...frame}
          id={id}
          players={props.players}
          exit={props.onExit}
          openLounge={openLounge}
          host={mode === "host"}
          canConfigure={false}
          rulesConfig={props.rulesConfig}
          onRulesChange={props.onRulesChange}
          quality={{
            mode: qualityMode,
            tier: qualityTier,
            onChange(m) {
              setQualityMode(m);
              saveQualityMode(m);
              const sc = stageRef.current;
              if (!sc) return;
              pausedRef.current = true;
              void sc
                .setQuality(m, (progress) => {
                  setLoadState(progress);
                  if (progress.ready) pausedRef.current = false;
                })
                .then((next) => {
                  setQualityTier(next);
                  pausedRef.current = false;
                  setLoadState((cur) =>
                    cur.ready ? cur : { percent: 100, label: "Hoàn tất!", ready: true },
                  );
                });
            },
          }}
          command={(k, n) => {
            if (k === "again" && mode === "local") {
              setFrame(null);
              setLoadState({
                percent: 0,
                label: "Đang khởi tạo cảnh 3D…",
                ready: false,
              });
              setRound((r) => r + 1);
            } else if (input.current) {
              input.current.command(k, n);
              const ui = input.current.status();
              setFrame((old) => old && { ...old, ui });
            }
          }}
        />
      ) : loadState.ready ? (
        <div className={styles.modal}>Đang vào sảnh…</div>
      ) : null}
    </main>
  );
}
