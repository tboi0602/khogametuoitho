"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { arenas, type SoloConfig } from "../logic/mode";
import type { LatDatOptions } from "./options";
import { startSolo } from "./solo-session";
import type { Quality } from "./rendering/quality";
import PauseMenu from "./components/PauseMenu";
import PerfOverlay from "./components/PerfOverlay";
import { SoloHud, hudState, type Hud } from "./components/SoloHud";
import s from "./game.module.css";
import ui from "./components/solo.module.css";
import menu from "./components/menu.module.css";

export default function SoloGame(props: GameViewProps<LatDatOptions> & Pick<SoloConfig, "map" | "maxHp" | "target">) {
  const { map, maxHp, target, matchId, playerId, onNextRound, onOpenLounge, onExit } = props;
  const live = useRef(props);
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const session = useRef<ReturnType<typeof startSolo> | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false),
    [started, setStarted] = useState(false);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [perf, setPerf] = useState(false);
  useEffect(() => {
    live.current = props;
  }, [props]);
  useEffect(() => {
    let key = "";
    const game = startSolo(
      canvas.current!,
      overlay.current!,
      () => live.current,
      { mode: "solo", map, maxHp, target },
      {
        loaded: setQuality,
        lock: setLocked,
        error: setError,
        perf: () => setPerf((old) => !old),
        state(v, portraits) {
          const next = hudState(v, playerId),
            value = JSON.stringify(next);
          if (key !== value) {
            key = value;
            setHud({ ...next, avatars: portraits(v.scores) });
          }
        },
      },
    );
    session.current = game;
    return () => {
      game.dispose();
      session.current = null;
    };
  }, [map, maxHp, target, matchId, playerId]);
  const stats = useCallback(() => session.current?.stats() ?? null, []);
  const result = hud?.phase === "done" || hud?.phase === "result";
  const name = arenas.find((a) => a.id === map)!.name;
  return (
    <div className={s.shell} data-playing={locked && !result}>
      <canvas ref={canvas} className={s.canvas} />
      <canvas ref={overlay} className={ui.effects} aria-hidden="true" />
      {hud && (
        <SoloHud
          hud={hud}
          self={playerId}
          exit={onExit}
          lounge={onOpenLounge}
          replay={
            onNextRound
              ? () =>
                  void onNextRound().then((ok) => {
                    if (!ok) onOpenLounge?.();
                  })
              : undefined
          }
        />
      )}
      {locked && !result && !hud?.spectator && <span className={s.crosshair} />}
      {!quality || error ? (
        <div className={menu.overlay}>
          <div className={menu.main}>
            <p className={menu.kicker}>Lật Đật · SOLO</p>
            <h2 className={menu.title}>{name}</h2>
            <p>{error || "Đang dựng đấu trường…"}</p>
            <button type="button" className={menu.option} onClick={onExit}>
              Rời phòng
            </button>
          </div>
        </div>
      ) : (
        !locked &&
        !result && (
          <PauseMenu
            name={name}
            first={!started}
            onExit={onExit}
            onLounge={onOpenLounge}
            quality={quality}
            onQuality={(q) => {
              session.current?.quality(q);
              setQuality(q);
            }}
            onResume={() => {
              session.current?.resume();
              setStarted(true);
            }}
          />
        )
      )}
      {perf && <PerfOverlay read={stats} />}
    </div>
  );
}
