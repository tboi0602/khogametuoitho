"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "@phosphor-icons/react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { usesPairServer } from "@/core/network/pair-runtime";
import type { Op } from "../../logic/canvas-ops";
import { GUESS_MS, hasPendingInk, WRITE_MS } from "../../logic/relay/phases";
import { relayRules } from "../../logic/relay/rules";
import type { RelayAction, RelayView } from "../../logic/relay/types";
import { normalizeSettings } from "../../logic/settings";
import { MatchEndActions } from "../components/MatchEndActions";
import { TimerBox } from "../components/TimerBox";
import { GalleryButton } from "../gallery/GalleryButton";
import shared from "../layout.module.css";
import { useCountdown } from "../use-countdown";
import { loadWordCatalog, prepareMatchPool } from "../words/word-bank";
import { AlbumStage } from "./components/AlbumStage";
import { DrawStage } from "./components/DrawStage";
import { RecapStage } from "./components/RecapStage";
import { TextStage } from "./components/TextStage";
import { createRelaySync } from "./relay-sync";
import { saveRevealedDrawings } from "./save-recap";
import styles from "./relay.module.css";

type ClientState = {
  view: RelayView;
  drawings: ReadonlyMap<string, readonly Op[]>;
  receivedAt: number;
};

const PHASE_LABELS = { write: "Ra từ", draw: "Vẽ", guess: "Đoán", recap: "Tổng kết", final: "Album" } as const;

export default function RelayGame({
  mode, players, playerId, sessionId, matchId, transport, rulesConfig,
  getConnectedPlayers, onExit, onMatchEnd, onNextRound, onOpenLounge,
}: GameViewProps<unknown>) {
  const [client, setClient] = useState<ClientState | null>(null);
  const syncRef = useRef<ReturnType<typeof createRelaySync> | null>(null);
  const dispatchRef = useRef<((action: RelayAction) => void) | null>(null);
  const restartRef = useRef<(() => Promise<boolean>) | undefined>(undefined);
  const connectedRef = useRef(getConnectedPlayers);
  const matchEndRef = useRef(onMatchEnd);
  useEffect(() => { connectedRef.current = getConnectedPlayers; }, [getConnectedPlayers]);
  useEffect(() => { matchEndRef.current = onMatchEnd; }, [onMatchEnd]);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const rules = normalizeSettings(rulesConfig);
    const serverHosted = mode !== "local" && usesPairServer("ve-doan-tu", players.length);

    void (async () => {
      let pool: ReturnType<typeof prepareMatchPool> = [];
      if (mode !== "guest" && !serverHosted) {
        const { catalog } = await loadWordCatalog();
        pool = prepareMatchPool(catalog, rules, players.length * 3);
      }
      if (cancelled) return;

      const randomWord = new Uint32Array(1);
      let endedMatch = "";
      const sync = createRelaySync((action) => runtime.dispatch(action));
      const runtime = createGameRuntime({
        group: { game: "ve-doan-tu", settings: rules },
        rules: relayRules,
        // Drawings are resent from the last confirmed op, so a newer view covers an older one.
        replaceable: "cumulative",
        mode, players, playerId, sessionId, matchId, transport,
        settings: {
          rules,
          pool,
          now: () => performance.now(),
          connected: mode === "host" ? () => connectedRef.current?.() ?? players : undefined,
        },
        random: () => crypto.getRandomValues(randomWord)[0] / 2 ** 32,
        onView(view) {
          if (cancelled) return;
          const drawings = sync.receive(view);
          saveRevealedDrawings(view, drawings);
          if (view.phase === "final" && endedMatch !== view.matchId) {
            endedMatch = view.matchId;
            matchEndRef.current?.();
          }
          setClient({ view, drawings, receivedAt: performance.now() });
        },
      });
      syncRef.current = sync;
      dispatchRef.current = runtime.dispatch;
      restartRef.current = runtime.restart;

      // Peer-to-peer host: the same clock the room server runs.
      let clock: number | undefined;
      const { state } = runtime;
      if (state) {
        let published = performance.now();
        clock = window.setInterval(() => {
          if (state.phase === "final") return;
          const now = performance.now();
          const { rev } = state;
          if (relayRules.mode === "turn-based") relayRules.onDeadline?.(state, now);
          if (rev === state.rev && !hasPendingInk(state) && now - published < 1000) return;
          published = now;
          runtime.publish();
        }, 250);
      }
      dispose = () => {
        window.clearInterval(clock);
        sync.dispose();
        runtime.dispose();
      };
    })();

    return () => {
      cancelled = true;
      dispose?.();
      syncRef.current = null;
      dispatchRef.current = null;
      restartRef.current = undefined;
    };
  }, [mode, players, playerId, sessionId, matchId, transport, rulesConfig]);

  const view = client?.view;
  const secondsLeft = useCountdown(view?.endsInMs ?? null, client?.receivedAt ?? 0);
  const drawSeconds = useMemo(() => normalizeSettings(rulesConfig).drawSeconds, [rulesConfig]);
  const draw = useCallback((ops: Op[]) => syncRef.current?.draw(ops) ?? { ops: [], full: false }, []);
  const finishDrawing = useCallback((delayMs: number) => syncRef.current?.finishDrawing(delayMs), []);
  const submitText = useCallback((text: string) => syncRef.current?.submitText(text), []);

  if (!client || !view) {
    return <main className="play-page"><div className={shared.loadingState}>Đang chuẩn bị giấy bút…</div></main>;
  }

  const { phase, step, steps } = view;
  const playing = phase === "write" || phase === "draw" || phase === "guess";
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Người chơi";
  const totalSeconds = phase === "draw" ? drawSeconds : (phase === "write" ? WRITE_MS : GUESS_MS) / 1000;
  const stageKey = `${view.matchId}:${step}`;

  return (
    <main className={shared.shell}>
      <header className={shared.topBar}>
        <div className={shared.topLeft}>
          <button type="button" className={shared.exitBtn} onClick={onExit} aria-label="Rời phòng" title="Rời phòng">
            <X size={18} weight="bold" aria-hidden="true" /><span>Rời</span>
          </button>
          <GalleryButton matchId={view.matchId} />
        </div>
        <div className={shared.wordDisplay}>
          <span className={shared.wordPrompt}>
            <span className={styles.modeName}>Tam sao thất bản · </span>{PHASE_LABELS[phase]}{playing ? ` ${step + 1}/${steps}` : ""}
          </span>
        </div>
        <div className={shared.topRight}>
          {playing && <TimerBox secondsLeft={secondsLeft} totalSeconds={totalSeconds} warn />}
        </div>
      </header>

      <div className={styles.body}>
        {playing && (
          <ul className={styles.people} aria-label="Người chơi">
            {view.players.map((p) => (
              <li key={p.id} className={[p.done ? styles.personDone : "", p.connected ? "" : styles.personAway].join(" ")}>
                {p.done && <Check size={14} weight="bold" aria-hidden="true" />}
                {p.name}{p.id === playerId ? " (Bạn)" : ""}
                <span className={styles.srOnly}>{!p.connected ? ", mất kết nối" : p.done ? ", đã xong" : ", đang làm"}</span>
              </li>
            ))}
          </ul>
        )}
        {phase === "draw" && (
          <DrawStage key={stageKey} prompt={view.prompt ?? ""} submitted={view.submitted}
            timeUp={secondsLeft === 0} onDraw={draw} onFinish={finishDrawing} />
        )}
        {(phase === "write" || phase === "guess") && (
          <TextStage key={stageKey} phase={phase} suggestions={view.suggestions} picture={view.picture}
            ops={view.picture ? client.drawings.get(view.picture.id) : undefined}
            submitted={view.submitted} timeUp={secondsLeft === 0} onSubmit={submitText} />
        )}
        {phase === "recap" && view.recap && (
          <RecapStage recap={view.recap} drawings={client.drawings} nameOf={nameOf} total={steps}
            leader={view.leaderId === playerId} leaderName={nameOf(view.leaderId)}
            onNext={() => dispatchRef.current?.({ type: "next", chain: view.recap!.chain, shown: view.recap!.shown })}
            onFinish={() => dispatchRef.current?.({ type: "finish" })} />
        )}
        {phase === "final" && view.recap && (
          <AlbumStage key={view.matchId} chains={view.recap.chains} drawings={client.drawings} nameOf={nameOf}
            abortedReason={view.abortedReason}
            actions={<MatchEndActions onNextRound={onNextRound && (() => onNextRound(restartRef.current))}
              onOpenLounge={onOpenLounge} onExit={onExit} />} />
        )}
      </div>
    </main>
  );
}
