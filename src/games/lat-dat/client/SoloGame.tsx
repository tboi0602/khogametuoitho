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
import { MatchLoading } from "./components/MatchLoading";

export default function SoloGame(props: GameViewProps<LatDatOptions> & Pick<SoloConfig, "map" | "maxHp" | "target">) {
  const { map, maxHp, target, matchId, playerId, onOpenLounge, onExit } = props;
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
  const name = arenas.find((a) => a.id === map)!.name;
  return (
    <div className={s.shell} data-playing={locked}>
      <canvas ref={canvas} className={s.canvas} />
      <canvas ref={overlay} className={ui.effects} aria-hidden="true" />
      {quality && !error && hud && <SoloHud hud={hud} self={playerId} />}
      {locked && !hud?.spectator && !hud?.respawn && <span className={s.crosshair} />}
      {!quality || error ? (
        <MatchLoading map={map} error={error} onExit={onExit} />
      ) : (
        !locked && (
          <PauseMenu
            train={map === "coal-express"}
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
