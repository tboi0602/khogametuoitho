"use client";

import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { rules, type Match } from "../logic/rules";
import { skills } from "../logic/shots";
import { normalize } from "../logic/settings";
import { renderer } from "./rendering/renderer";
import { bindInput } from "./controls/input";
import { stadium } from "./audio/stadium";
import styles from "./cup.module.css";

export default function CupGame({
  mode,
  players,
  playerId,
  sessionId,
  matchId,
  transport,
  rulesConfig,
  onExit,
  onNextRound,
}: GameViewProps<unknown>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<ReturnType<typeof bindInput> | null>(null);
  const skillButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const audio = useRef<ReturnType<typeof stadium> | null>(null);
  const [muted, setMuted] = useState(false);
  const [round, setRound] = useState(0);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");
  const local = mode === "local";
  const side = local ? 0 : players.findIndex((p) => p.id === playerId);
  const { duration, target, recharge } = normalize(rulesConfig);
  useEffect(() => {
    const draw = renderer(
      canvas.current!.getContext("2d")!,
      players.map((p) => p.name),
    );
    const sound = (audio.current = stadium());
    let view: Match | undefined,
      event = 0,
      done = false;
    const runtime = createGameRuntime({
      mode,
      players,
      playerId,
      sessionId,
      matchId,
      transport,
      settings: { duration, target, recharge },
      random: Math.random,
      rules,
      publicView: true,
      replaceable: true,
      onStale: (waiting) => setError(waiting ? "Đang chờ chủ phòng…" : ""),
      onView(s) {
        view = s;
        s.players.forEach((p, i) => {
          const button = skillButtons.current[i];
          if (!button) return;
          const { icon, name } = skills[p.skill];
          if (button.dataset.icon !== icon) {
            button.dataset.icon = icon;
            button.style.backgroundImage = "url(/games/sky-cup/" + icon + ".webp)";
            button.setAttribute("aria-label", name);
            button.title = name + " · Tự ngắm khung thành";
          }
          button.dataset.ready = String(p.cooldown <= 0);
        });
        if (event < s.event) {
          sound.play(s.sounds.slice(event - s.event));
          event = s.event;
        }
        if (s.winner >= 0 && !done) {
          done = true;
          setFinished(true);
        }
      },
    });
    let last = performance.now(),
      elapsed = 0,
      tick = 0;
    function simulate() {
      const now = performance.now();
      elapsed += Math.min(1.5, (now - last) / 1000);
      last = now;
      let publish = false;
      while (elapsed >= 1 / 60) {
        elapsed -= 1 / 60;
        if (runtime.state && !done) {
          runtime.step(1 / 60, now);
          if (++tick % 2 === 0 || runtime.state.winner >= 0) publish = true;
        }
      }
      if (publish) runtime.publish();
    }
    const controls = (input.current = bindInput(
      local,
      (i, keys) => {
        if (runtime.state) simulate();
        runtime.dispatch(keys, local ? players[i].id : playerId);
      },
      sound.unlock,
    ));
    const timer = runtime.state ? window.setInterval(simulate, 1000 / 60) : undefined;
    let frame = 0;
    function animate() {
      if (view) draw(view);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      window.clearInterval(timer);
      cancelAnimationFrame(frame);
      runtime.dispose();
      controls.dispose();
      sound.dispose();
    };
  }, [local, mode, players, playerId, sessionId, matchId, transport, duration, target, recharge, round]);
  useEffect(() => {
    if (muted) audio.current?.mute(true);
  }, [round, muted]);
  return (
    <main className={styles.game} data-online={!local}>
      <header>
        <button onClick={onExit}>← Rời sân</button>
        <b>
          {local ? "Siêu Cúp Sân Mây" : side ? "Bạn · Đỏ" : "Bạn · Xanh"} · {target} bàn
        </b>
        <button
          onClick={() => {
            audio.current?.mute(!muted);
            setMuted(!muted);
          }}
        >
          {muted ? "Bật âm" : "Tắt âm"}
        </button>
      </header>
      <canvas aria-label="Sân bóng 1 đấu 1" ref={canvas} width={1440} height={810} />
      {error && <strong role="alert">{error}</strong>}
      {finished ? (
        <div className={styles.result}>
          {mode === "guest" ? (
            "Chờ chủ phòng tái đấu…"
          ) : (
            <button
              onClick={() => {
                if (local) {
                  setFinished(false);
                  setRound((r) => r + 1);
                } else if (!onNextRound?.()) setError("Đối thủ đã rời phòng.");
              }}
            >
              Tái đấu
            </button>
          )}
        </div>
      ) : (
        <footer>
          {(local ? [0, 1] : [side]).map((team, i) => (
            <div key={team} data-team={team}>
              {["←", "→", "↑", "Sút", "★"].map((label, j) => {
                const change = (id: number, down: boolean) =>
                  input.current?.update(String(id), i, 1 << j, down);
                return (
                  <button
                    key={j}
                    ref={
                      j === 4
                        ? (node) => {
                            skillButtons.current[team] = node;
                          }
                        : undefined
                    }
                    title={
                      j === 3
                        ? "Chạm sút thẳng • Giữ sút cong • Giữ đầy sút bổng"
                        : j === 4
                          ? "Tuyệt chiêu tự ngắm"
                          : undefined
                    }
                    aria-label={["Trái", "Phải", "Nhảy", "Sút", "Tuyệt chiêu"][j]}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      change(e.pointerId, true);
                    }}
                    onLostPointerCapture={(e) => change(e.pointerId, false)}
                  >
                    {j === 4 ? null : label}
                    <small>{(local && team ? ["", "", "", "L", "K"] : ["A", "D", "W", "X", "Z"])[j]}</small>
                  </button>
                );
              })}
            </div>
          ))}
        </footer>
      )}
    </main>
  );
}
