"use client";

import { useEffect, useRef, useState } from "react";
import { GameController, X } from "@phosphor-icons/react";
import { SpeakerHighIcon } from "@phosphor-icons/react/dist/ssr/SpeakerHigh";
import { SpeakerSlashIcon } from "@phosphor-icons/react/dist/ssr/SpeakerSlash";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import type { Result } from "../logic/match";
import type { PlayerView, TurnAction } from "../logic/protocol";
import { tienLenRules } from "../logic/rules";
import { normalizeSettings } from "../logic/settings";
import { createCardSound } from "./audio/card-sound";
import { Board } from "./components/Board";
import { ResultCard, ScoreHistory } from "./components/ScoreHistory";
import styles from "./table.module.css";

const MUTE_KEY = "kgt:tien-len:muted";

function readHistory(key: string): Result[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

export default function TienLenGame({
  mode, players, playerId, sessionId, matchId, rulesConfig, transport, getConnectedPlayers, onExit, onNextRound,
}: GameViewProps<unknown>) {
  const [snapshot, setSnapshot] = useState<{ view: PlayerView; receivedAt: number; history: Result[] } | null>(null);
  const [rematchError, setRematchError] = useState("");
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
  });
  const mutedRef = useRef(muted);
  const soundRef = useRef<ReturnType<typeof createCardSound>>(null);
  const dispatch = useRef<(action: TurnAction) => void>(null);
  const restart = useRef<(() => Promise<boolean>) | undefined>(undefined);
  const [starting, setStarting] = useState(false);
  const historyKey = `kgt:tien-len:history:v1:${sessionId}`;

  useEffect(() => {
    const sound = createCardSound();
    soundRef.current = sound;
    const unlock = () => { if (!mutedRef.current) sound.unlock(); };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      soundRef.current = null;
      sound.dispose();
    };
  }, []);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    // Let React's development effect replay settle before publishing any hands.
    const setup = window.setTimeout(() => {
      let history = readHistory(historyKey);
      let cardsLeft: number | undefined;
      const randomWord = new Uint32Array(1);
      let timer: number | undefined;
      const schedule = () => {
        window.clearTimeout(timer);
        if (!runtime.state || tienLenRules.mode !== "turn-based") return;
        const deadline = tienLenRules.getNextDeadline?.(runtime.state);
        if (deadline == null) return;
        timer = window.setTimeout(() => {
          const now = performance.now();
          if (now < deadline) schedule();
          else runtime.step(0, now);
        }, Math.max(1, Math.ceil(deadline - performance.now())));
      };
      const runtime = createGameRuntime({
        group:{game:"tien-len",settings:rulesConfig,previous:history[0] && {number:history[0].number,winner:history[0].winner}},
        rules: tienLenRules, mode, players, playerId, sessionId, matchId, transport,
        settings: {
          settings: normalizeSettings(rulesConfig), previous: history.at(0),
          connected: getConnectedPlayers, now: () => performance.now(),
        },
        // The lobby's match seed is public. Use the host's own shuffle randomness.
        random: () => crypto.getRandomValues(randomWord)[0] / 2 ** 32,
        onView(view) {
          const remaining = view.match.players.reduce((total, player) => total + player.count, 0);
          // Passing, snapshot sync and rejected moves do not remove cards.
          if (cardsLeft !== undefined && remaining < cardsLeft && !mutedRef.current) {
            void soundRef.current?.play();
          }
          cardsLeft = remaining;
          const result = view.match.result;
          if (result && history[0]?.number !== result.number) history = [result, ...history];
          if (mode !== "guest") queueMicrotask(schedule);
          setSnapshot({ view, receivedAt: performance.now(), history });
        },
      });
      dispatch.current = runtime.dispatch;
      restart.current = runtime.restart;

      dispose = () => {
        window.clearTimeout(timer);
        runtime.dispose();
      };
    }, 0);
    return () => {
      window.clearTimeout(setup);
      dispose?.();
      dispatch.current = null;
      restart.current = undefined;
    };
  }, [mode, players, playerId, sessionId, matchId, rulesConfig, transport, getConnectedPlayers, historyKey]);

  const result = snapshot?.view.match.result;
  const completedHistory = result ? snapshot.history : null;
  useEffect(() => {
    if (!completedHistory) return;
    try { localStorage.setItem(historyKey, JSON.stringify(completedHistory)); } catch { /* Storage unavailable. */ }
  }, [completedHistory, historyKey]);
  return <main className="play-page">
    <header className="play-header">
      <button className={styles.soundToggle} type="button" aria-label="Tắt tiếng đánh bài" aria-pressed={muted}
        title={muted ? "Bật tiếng đánh bài" : "Tắt tiếng đánh bài"} onClick={() => {
          const next = !muted;
          mutedRef.current = next;
          setMuted(next);
          if (!next) soundRef.current?.unlock();
          try { localStorage.setItem(MUTE_KEY, next ? "1" : "0"); } catch { /* Storage unavailable. */ }
        }}>
        {muted ? <SpeakerSlashIcon size={20} aria-hidden="true" /> : <SpeakerHighIcon size={20} aria-hidden="true" />}
      </button>
      <div><GameController size={21} weight="fill" aria-hidden="true" /> Tiến Lên Miền Nam</div>
      <button type="button" onClick={onExit} aria-label="Rời phòng" title="Rời phòng"><X size={20} /></button>
    </header>
    {snapshot ? <div className={styles.gameContent}>
      {result ? <>
        <ResultCard result={result} showWinner />
        <div className="button-row">{onNextRound
          ? <button type="button" className="button primary" disabled={starting} onClick={async () => {
            setStarting(true);setRematchError("");
            try {
              if (!await onNextRound(restart.current)) setRematchError("Không thể mở ván mới. Hãy kiểm tra số người và trạng thái chế độ.");
            } catch {setRematchError("Chưa thể mở ván mới. Hãy thử lại.");}
            finally {setStarting(false);}
          }}>Ván tiếp theo</button>
          : <p>Chờ chủ phòng mở ván tiếp theo.</p>}</div>
        {rematchError && <p role="status">{rematchError}</p>}
      </> : <Board view={snapshot.view} receivedAt={snapshot.receivedAt} send={(action) => dispatch.current?.(action)} />}
      <ScoreHistory results={snapshot.history} />
    </div> : <section className="connecting-state"><div className="loading-maze" /><h1>Đang nhận bài…</h1></section>}
  </main>;
}
