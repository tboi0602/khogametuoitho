"use client";
import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { usesPairServer } from "@/core/network/pair-runtime";
import { rules, reconcile, type View } from "../logic/rules";
import { settings } from "../logic/settings";
import { controls, type Status } from "./controls/input";
import { stage } from "./rendering/renderer";
import { guestFrames, interpolateView } from "./rendering/motion-frames";
import Hud from "./components/Hud";
import styles from "./game.module.css";
import { createEndSession } from "./end-session";

const rounds = new Map<string, number>();
export default function Game(props: GameViewProps<unknown>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const brushRing = useRef<HTMLSpanElement>(null);
  const input = useRef<ReturnType<typeof controls> | null>(null);
  const [frame, setFrame] = useState<{ v: View; ui: Status } | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { mode, playerId: id, matchId } = props;
  useEffect(() => {
    const initial = latest.current;
    let scene: ReturnType<typeof stage>;
    try {
      scene = stage(canvas.current!, settings(initial.rulesConfig).map);
    } catch {
      const timer = setTimeout(
        () => setError("Không khởi tạo được WebGL 2. Hãy bật tăng tốc đồ họa."),
        0,
      );
      return () => clearTimeout(timer);
    }
    let v: View | undefined,
      anim = 0;
    const skins = new Map<string, string>();
    const control = controls(canvas.current!, id, scene, (a) =>
      runtime.dispatch(a),
    );
    input.current = control;
    const ring = brushRing.current!;
    let guests = guestFrames();
    let previous: View | undefined, current: View | undefined;
    const isRemote =
      mode === "guest" ||
      (mode !== "local" && usesPairServer("tron-trong-tranh", initial.players.length));
    const runtime = createGameRuntime({
      ...initial,
      group: { game: "tron-trong-tranh", settings: settings(initial.rulesConfig) },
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
        if(v && next.matchId!==v.matchId){skins.clear();guests=guestFrames();previous=undefined;current=undefined;}
        if (isRemote) guests.push(next, performance.now());
        v = next;
        control.update(next);
        if (next.update) skins.set(next.update.id, next.update.skin);
        // Every snapshot carries the authoritative palette so a late joiner or
        // a peer that missed an ACK still renders identical colours.
        for (const doll of next.dolls) skins.set(doll.id, doll.skin);
      },
    });
    const endSession = createEndSession({
      players: () => latest.current.getConnectedPlayers?.() ?? initial.players,
      openLounge: () => latest.current.onOpenLounge?.(),
      nextRound: () => {
        rounds.set(initial.sessionId, (runtime.state?.config.round ?? 0) + 1);
        return latest.current.onNextRound?.(runtime.restart) ?? Promise.resolve(false);
      },
      onError: setError,
    });
    let last = performance.now(),
      acc = 0,
      net = 0,
      hud = 0;
    function loop(now: number) {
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
        if (v?.phase === "sync" && v.update)
          runtime.dispatch({
            type: "received",
            id: v.update.id,
            seq: v.update.seq,
          });
        if (mode === "host" && v) endSession.update(v);
      }
      if (v) {
        if (v.phase === "hide" || (v.phase === "lobby" && control.ink.seq))
          skins.set(id, control.ink.skin);
        if (now >= hud) {
          setFrame({ v, ui: control.status() });
          hud = now + (control.look.painting ? 32 : 85);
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
      cancelAnimationFrame(anim);
      endSession.dispose();
      runtime.dispose();
      ring.hidden = true;
      control.dispose();
      scene.dispose();
      input.current = null;
    };
  }, [round, id, matchId, mode]);
  const openLounge = () => {
    if (mode === "local") {
      setError("");
      setFrame(null);
      setRound(r => r + 1);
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
      {error ? (
        <div className={styles.modal}>
          {error}
          {(mode === "local" || props.onOpenLounge || frame?.v.phase === "end") &&
            <button onClick={openLounge}>Về sảnh</button>}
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
          command={(k, n) => {
            if (k === "again" && mode === "local") {
              setFrame(null);
              setRound((r) => r + 1);
            } else if (input.current) {
              input.current.command(k, n);
              const ui = input.current.status();
              setFrame((old) => old && { ...old, ui });
            }
          }}
        />
      ) : (
        <div className={styles.modal}>Đang vào sảnh…</div>
      )}
    </main>
  );
}
