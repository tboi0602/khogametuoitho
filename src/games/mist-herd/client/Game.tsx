"use client";
import { preference, saveMode, type Mode } from "./rendering/quality/tiers";

import { herdCodec } from "../logic/herd-codec";
import { settings } from "../logic/settings";
import { GameMenu } from "./components/GameMenu";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { usesPairServer } from "@/core/network/pair-runtime";
import { getRoomRtt } from "@/core/network/ping";
import { selfPrediction } from "./controls/predict-self";
import { selectedMap, maps } from "../logic/maps";
import {
  hunterForRound,
  recordRoomSeries,
  seriesForRoom,
} from "./rounds";
import { exportSeries, type SeriesCarry } from "../logic/scoring";
import { rules, type View } from "../logic/rules";
import { tickSeconds, publishEvery, motionBuffer } from "./rendering/motion";
import { renderer } from "./rendering/renderer";
import { controls } from "./controls/input";
import { readLevels, saveLevels } from "./audio/engine/settings";
import { forestAudio } from "./audio/forest-audio";
import { Rematch } from "./components/Rematch";
import { spectatorCamera } from "./controls/spectator";
import { Hud } from "./components/Hud";
import styles from "./game.module.css";
import { sessionClock } from "./session-clock";

export default function Game(props: GameViewProps<unknown>) {
  const {
    mode,
    players,
    playerId,
    sessionId,
    matchId,
    transport,
    options,
    onExit,
    onNextRound,
    onOpenLounge,
    getConnectedPlayers,
    connectedPlayerIds,
  } = props;
  const vote = useRef<() => void>(() => { });
  const next = useEffectEvent(async (restart?:()=>Promise<boolean>) => onNextRound?.(restart) ?? false);
  const [round, restart] = useState(0);
  const [view, setView] = useState<View>();
  const [loading, setLoading] = useState<{
    percent: number;
    stage: string;
    done: boolean;
  }>({ percent: 0, stage: "Đang vào rừng…", done: false });
  const [error, setError] = useState("");
  const marker = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [keys] = useState(() => new Set<string>());
  const [zoom, setZoom] = useState(2);
  const [menu, setMenu] = useState(false);
  const controller = useRef<ReturnType<typeof controls>>(undefined);
  const [free, setFree] = useState(false);
  const [modeSetting, setModeSetting] = useState<Mode>(preference);
  const graphics = useRef<ReturnType<typeof renderer>>(undefined);
  const [levels, setLevels] = useState(readLevels);
  const [muted, setMuted] = useState(false);
  const sound = useRef<ReturnType<typeof forestAudio>>(undefined);
  const localSeries = useRef<{ key: string; carry: SeriesCarry } | undefined>(
    undefined,
  );
  const configKey = JSON.stringify(settings(props.rulesConfig));
  const map = selectedMap(props.rulesConfig);
  const soloDeer = options === "deer";
  useEffect(() => {
    const el = canvas.current!;
    if (!el.getContext("webgl2", { antialias: true })) {
      const warning = requestAnimationFrame(() =>
        setError("Cần bật WebGL 2 để chơi trên thiết bị này."),
      );
      return () => cancelAnimationFrame(warning);
    }
    setLoading({ percent: 0, stage: "Đang vào rừng…", done: false });
    const scene = renderer(el, map, marker.current!, (p) => setLoading(p)),
      input = controls(
        el,
        keys,
        (value) => {
          setFree(value);
          if (!value) setMenu(false);
        },
        setZoom,
      ),
      audio = forestAudio();
    graphics.current = scene;
    sound.current = audio;
    controller.current = input;
    const toggle = (e: KeyboardEvent) => {
      if (e.code === "Escape") setMenu(false);
      if (e.code === "KeyM" && !e.repeat) setMuted((m) => !m);
    };
    window.addEventListener("keydown", toggle);
    let latest: View | undefined,
      launching = false;
    let spectator = spectatorCamera(),
      motion = motionBuffer();
    const self = selfPrediction();
    let sentKeys = "";
    let hud: View | undefined;
    const isRemote = mode === "guest" || (mode !== "local" && usesPairServer("mist-herd", players.length));
    const runtime = createGameRuntime({
      group: { game: "mist-herd", settings: JSON.parse(configKey) },
      rules,
      mode,
      players,
      playerId,
      sessionId,
      matchId,
      transport,
      replaceable: true,
      codec: herdCodec,
      settings: {
        config: settings(JSON.parse(configKey)),
        soloDeer,
        connected: getConnectedPlayers,
        map,
        hunterId:
          mode === "host" && transport
            ? hunterForRound(transport, matchId, players, Math.random)
            : undefined,
        series:
          mode === "local"
            ? localSeries.current?.carry
            : mode === "host" && !isRemote
              ? seriesForRoom(transport)
              : undefined,
      },
      random: Math.random,
      onView(v) {
        if(latest && v.matchId!==latest.matchId){
          motion=motionBuffer();spectator=spectatorCamera();hud=undefined;
          self.reset();
          input.reset();audio?.clear();launching=false;
        }
        if (v.winner && v.summary) {
          const lastHunter = v.roster.find((p) => p.hunter)?.id;
          if (mode === "host" && transport && !isRemote) {
            recordRoomSeries(transport, v.matchId, v.summary, lastHunter);
          } else if (mode === "local") {
            const key = `${v.matchId}#${round}`;
            if (localSeries.current?.key !== key) {
              localSeries.current = {
                key,
                carry: exportSeries(
                  v.summary,
                  localSeries.current?.carry ?? null,
                  lastHunter,
                ),
              };
            }
          }
        }
        latest = v;
        audio?.update(v);
        if (isRemote) {
          motion.receive(v);
          self.correct(v, ((transport && getRoomRtt(transport)) ?? 100) / 1000 + 0.04);
        }
        if (
          !hud ||
          v.tick - hud.tick >= 6 ||
          v.winner !== hud.winner ||
          v.night !== hud.night ||
          v.change?.phase !== hud.change?.phase ||
          v.inReach !== hud.inReach ||
          v.actors[v.me].strike !== hud.actors[hud.me].strike ||
          v.hide !== hud.hide ||
          v.aim !== hud.aim ||
          v.open !== hud.open ||
          v.barricade.hp !== hud.barricade.hp ||
          v.barricade.hit !== hud.barricade.hit ||
          v.barricade.canSet !== hud.barricade.canSet ||
          v.cooldown !== hud.cooldown ||
          v.callCooldown !== hud.callCooldown ||
          v.ready !== hud.ready ||
          (v.bowCooldown > 0) !== (hud.bowCooldown > 0) ||
          (v.attackCooldown > 0) !== (hud.attackCooldown > 0) ||
          v.shot !== hud.shot ||
          v.remaining !== hud.remaining ||
          v.actors[v.me].alive !== hud.actors[hud.me].alive ||
          v.rematch.count !== hud.rematch.count
        ) {
          hud = v;
          setView(v);
        }
      },
    });
    vote.current = () => {
      if (!latest?.winner || launching) return;
      if (mode === "local") {
        launching = true;
        restart((r) => r + 1);
        return;
      }
      runtime.dispatch({
        yaw: 0,
        forward: 0,
        side: 0,
        run: false,
        call: false,
        use: false,
        vote: !latest.rematch.voted,
      });
    };
    function enter(e: KeyboardEvent) {
      if (
        e.code === "Enter" &&
        !e.repeat &&
        !(e.target instanceof HTMLButtonElement)
      )
        vote.current();
    }
    window.addEventListener("keydown", enter);
    let last = performance.now(),
      lastPaint = last,
      acc = 0,
      tick = 0;
    let checkingRound = false;
    let retryAt = 0;
    function loop(now: number, paint: boolean) {
      if (launching) return;
      const dt = Math.max(0, Math.min(0.2, (now - last) / 1000));
      last = now;

      const { yaw, pitch } = input.update(
        dt,
        latest?.hunter === true,
        !!latest?.change && latest.actors[latest.me].alive,
      );
      acc += dt;
      while (acc >= tickSeconds) {
        if (runtime.state) motion.beforeStep(runtime.state);
        // A guest moves at once, and tells the host as soon as the keys change.
        const keysNow = isRemote ? input.movement(latest?.hunter === true) : undefined;
        if (keysNow && latest) self.step(latest, keysNow, tickSeconds);
        const changed = !!keysNow && `${keysNow.forward},${keysNow.side},${keysNow.run}` !== sentKeys;
        if (
          (runtime.state || changed || tick % publishEvery === 0) &&
          !latest?.change &&
          latest?.actors[latest.me]?.alive
        ) {
          const action = input.read(latest?.hunter === true, !!latest?.night);
          sentKeys = `${action.forward},${action.side},${action.run}`;
          runtime.dispatch(action);
        }
        runtime.step(tickSeconds, now);
        if (tick % publishEvery === 0) runtime.publish();
        tick++;
        acc -= tickSeconds;
      }
      if (latest) {
        if (paint) {
          const paintDt = Math.max(0, Math.min(0.2, (now - lastPaint) / 1000));
          lastPaint = now;
          const observer = spectator(
            latest.actors[latest.me],
            keys,
            yaw,
            pitch,
            paintDt,
            latest.edge,
          );
          const frame = motion.sample(latest, runtime.state, acc, paintDt);
          const listener = scene.draw(
            isRemote && !observer ? self.apply(frame, acc / tickSeconds) : frame,
            yaw,
            pitch,
            now / 1000,
            observer,
            input.zoom,
          );
          if (listener) audio?.listen(listener, latest.open);
        }
        if (mode === "host" && latest.rematch.unanimous && !launching && !checkingRound && now >= retryAt) {
          checkingRound = true;
          void next(runtime.restart).then(started => { launching = started && !runtime.restart; }).catch(() => {
            // Keep drawing the results if the release policy cannot be refreshed.
          }).finally(() => {
            retryAt = performance.now() + 3000;
            checkingRound = false;
          });
        }
      }
    }
    const stopClock = sessionClock(loop);
    return () => {
      stopClock();
      window.removeEventListener("keydown", enter);
      runtime.dispose();
      input.dispose();
      graphics.current = undefined;
      scene.dispose();
      window.removeEventListener("keydown", toggle);
      audio?.dispose();
      controller.current = undefined;
      sound.current = undefined;
    };
  }, [
    mode,
    players,
    playerId,
    sessionId,
    matchId,
    transport,
    round,
    getConnectedPlayers,
    soloDeer,
    configKey,
    map,
    keys,
  ]);
  useEffect(() => sound.current?.levels(levels), [levels, round]);
  useEffect(() => sound.current?.mute(muted), [muted, round]);
  return (
    <main className={styles.game} data-night={!!view?.night}>
      <canvas
        style={{ cursor: free ? "default" : "none" }}
        ref={canvas}
        aria-label="Rừng Giả nai"
      />
      <div className={styles.nameplates} ref={marker} />
      {view && (
        <Hud
          zoom={zoom}
          v={view}
          keys={keys}
          connectedIds={connectedPlayerIds}
        />
      )}
      {view?.winner && (
        <Rematch
          view={view}
          local={mode === "local"}
          onVote={() => vote.current()}
        />
      )}
      {(!view || !loading.done || error) && (
        <div className={styles.result}>
          <small>
            {maps.find((m) => m.value === map)?.label} · Giả nai
          </small>
          <h1>{error || loading.stage}</h1>
          {!error && (
            <div className={styles.loadBar} aria-label="Tiến trình tải">
              <i style={{ transform: `scaleX(${loading.percent / 100})` }} />
            </div>
          )}
        </div>
      )}
      {view && free && !menu && (
        <div className={styles.unlock}>
          Nhấp vào cảnh chơi hoặc nhấn Ctrl để hiện chuột
        </div>
      )}
      <GameMenu
        levels={levels}
        changeLevels={(v) => {
          setLevels(v);
          saveLevels(v);
        }}
        quality={modeSetting}
        selectQuality={(value) => {
          setModeSetting(value);
          saveMode(value);
          graphics.current?.select(value);
        }}
        open={menu}
        view={view}
        muted={muted}
        mute={() => setMuted((m) => !m)}
        toggle={() => {
          if (menu) controller.current?.lock();
          else controller.current?.unlock();
          setMenu(!menu);
        }}
        exit={onExit}
        openLounge={onOpenLounge}
        vote={() => {
          setMenu(false);
          controller.current?.lock();
          vote.current();
        }}
      />
    </main>
  );
}
