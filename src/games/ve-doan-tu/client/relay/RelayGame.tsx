"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime, matchRole } from "@/core/game/runtime";
import type { Op } from "../../logic/canvas-ops";
import { GUESS_MS, hasPendingInk, WRITE_MS } from "../../logic/relay/phases";
import { relayRules } from "../../logic/relay/rules";
import type { RelayAction, RelayView } from "../../logic/relay/types";
import { normalizeSettings } from "../../logic/settings";
import { MatchEndActions } from "../components/MatchEndActions";
import { TimerBox } from "../components/TimerBox";
import { useShowExport } from "../export/ShowExport";
import { MatchHeader } from "../match/MatchHeader";
import match from "../match/match.module.css";
import { Desk } from "../theme/Desk";
import { useMatchSounds } from "../audio/use-match-sounds";
import { useCountdown } from "../use-countdown";
import { loadWordCatalog, prepareMatchPool } from "../words/word-bank";
import { AlbumStage } from "./components/AlbumStage";
import { DrawStage } from "./components/DrawStage";
import { PeopleList } from "./components/PeopleList";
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

const MODE_NAMES = { classic: "", relay: "Tam sao thất bản", stitch: "Vẽ nối tiếp" } as const;

export default function RelayGame({
  mode, players, playerId, sessionId, matchId, transport, rulesConfig,
  getConnectedPlayers, awayPlayerIds, onExit, onMatchEnd, onNextRound, onOpenLounge,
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
    const { remote } = matchRole("ve-doan-tu", mode, players.length);

    void (async () => {
      let pool: ReturnType<typeof prepareMatchPool> = [];
      if (!remote) {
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

  const job = useShowExport();
  const view = client?.view;
  const secondsLeft = useCountdown(view?.endsInMs ?? null, client?.receivedAt ?? 0);
  useMatchSounds(view?.matchId, view?.phase, view?.step, secondsLeft, playerId);
  const drawSeconds = useMemo(() => normalizeSettings(rulesConfig).drawSeconds, [rulesConfig]);
  const draw = useCallback((ops: Op[]) => syncRef.current?.draw(ops) ?? { ops: [], full: false }, []);
  const finishDrawing = useCallback((delayMs: number) => syncRef.current?.finishDrawing(delayMs), []);
  const submitText = useCallback((text: string) => syncRef.current?.submitText(text), []);

  if (!client || !view) {
    return <Desk busy><div className={match.loading}>Đang trải giấy, gọt bút…</div></Desk>;
  }

  const { phase, step, steps } = view;
  const playing = phase === "write" || phase === "draw" || phase === "guess";
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "Người chơi";
  const totalSeconds = phase === "draw" ? drawSeconds : (phase === "write" ? WRITE_MS : GUESS_MS) / 1000;
  const stageKey = `${view.matchId}:${step}`;

  const headline = phase === "draw" ? <><small>Hãy vẽ</small><strong className={match.tape} data-word={view.prompt}>{view.prompt}</strong></>
    : phase === "recap" || phase === "final" ? <strong>{MODE_NAMES[view.mode]}</strong>
      : <strong>{phase === "write" ? "Ra từ" : "Đoán tranh"}</strong>;

  return (
    <Desk>
      <MatchHeader matchId={view.matchId} onExit={onExit} onOpenLounge={phase === "final" ? undefined : onOpenLounge}
        timer={playing && <TimerBox secondsLeft={secondsLeft} totalSeconds={totalSeconds} warn />}>
        {headline}
        {playing && step > 0 && <small>{view.mode === "stitch" ? `Phần ${step}/${steps - 1}` : `Bước ${step + 1}/${steps}`}</small>}
      </MatchHeader>

      {playing ? (
        <div className={match.workspace}>
          <div className={match.stage}>
            {phase === "draw" ? (
              <DrawStage key={stageKey} above={view.above} drawings={client.drawings}
                stitched={view.mode === "stitch"} continues={view.mode === "stitch" && step < steps - 1} submitted={view.submitted}
                timeUp={secondsLeft === 0} onDraw={draw} onFinish={finishDrawing} />
            ) : (
              <TextStage key={stageKey} phase={phase} suggestions={view.suggestions} picture={view.picture}
                keepsWord={view.mode === "stitch"}
                ops={view.picture ? client.drawings.get(view.picture.id) : undefined}
                submitted={view.submitted} timeUp={secondsLeft === 0} onSubmit={submitText} />
            )}
          </div>
          <PeopleList awayPlayerIds={awayPlayerIds} players={view.players} selfId={playerId} />
        </div>
      ) : (
        <div className={styles.show}>
          {phase === "recap" && view.recap && (
            <RecapStage job={job} mode={view.mode} parts={steps - 1} recap={view.recap} drawings={client.drawings} nameOf={nameOf} total={view.players.length}
              leader={view.leaderId === playerId} leaderName={nameOf(view.leaderId)} secondsLeft={secondsLeft}
              onNext={() => dispatchRef.current?.({ type: "next", chain: view.recap!.chain, shown: view.recap!.shown })}
              onFinish={() => dispatchRef.current?.({ type: "finish" })} />
          )}
          {phase === "final" && view.recap && (
            <AlbumStage job={job} key={view.matchId} mode={view.mode} chains={view.recap.chains} drawings={client.drawings} nameOf={nameOf}
              abortedReason={view.abortedReason}
              actions={<MatchEndActions onMat onNextRound={onNextRound && (() => onNextRound(restartRef.current))}
                onOpenLounge={onOpenLounge} onExit={onExit} />} />
          )}
        </div>
      )}
    </Desk>
  );
}
