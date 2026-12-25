"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime, matchRole } from "@/core/game/runtime";
import type { Op } from "../logic/canvas-ops";
import { checkDisconnects } from "../logic/phases";
import { veDoanTuRules } from "../logic/rules";
import { normalizeSettings } from "../logic/settings";
import type { Action, LogItem, PlayerRow, View } from "../logic/types";
import { entryId } from "../logic/words/pool";
import { GuessPanel } from "./components/GuessPanel";
import {
  FinalPodiumOverlay,
  TurnSummaryOverlay,
  WordPickerOverlay,
} from "./components/Overlays";
import { MatchEndActions } from "./components/MatchEndActions";
import { PlayerSidebar } from "./components/PlayerSidebar";
import { TimerBox } from "./components/TimerBox";
import { WordHeadline } from "./components/WordHeadline";
import { Whiteboard } from "./drawing/Whiteboard";
import { saveDrawing } from "./gallery/gallery-store";
import { MatchHeader } from "./match/MatchHeader";
import styles from "./match/match.module.css";
import { Desk } from "./theme/Desk";
import { useMatchSounds } from "./audio/use-match-sounds";
import { useCountdown } from "./use-countdown";
import { markWordUsed } from "./words/used-store";
import { loadWordCatalog, prepareMatchPool } from "./words/word-bank";
import { createViewSync } from "./view-sync";

type ClientState = {
  view: View;
  players: PlayerRow[];
  ops: Op[];
  log: LogItem[];
  receivedAt: number;
};

export default function VeDoanTuGame({
  mode,
  players,
  playerId,
  sessionId,
  matchId,
  transport,
  rulesConfig,
  getConnectedPlayers,
  awayPlayerIds,
  getRoundPlayers,
  onExit,
  onMatchEnd,
  onNextRound,
  onOpenLounge,
}: GameViewProps<unknown>) {
  const [client, setClient] = useState<ClientState | null>(null);

  const dispatchRef = useRef<((action: Action) => void) | null>(null);
  const restartRef = useRef<(() => Promise<boolean>) | undefined>(undefined);
  const roundPlayersRef = useRef(getRoundPlayers);
  const connectedRef = useRef(getConnectedPlayers);
  const matchEndRef = useRef(onMatchEnd);
  useEffect(() => { roundPlayersRef.current = getRoundPlayers; }, [getRoundPlayers]);
  useEffect(() => { connectedRef.current = getConnectedPlayers; }, [getConnectedPlayers]);
  useEffect(() => { matchEndRef.current = onMatchEnd; }, [onMatchEnd]);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;

    const rules = normalizeSettings(rulesConfig);
    const { serverHosted, remote } = matchRole("ve-doan-tu", mode, players.length);

    void (async () => {
      // The server already owns its word bank. Do not delay every rematch with
      // an unrelated manifest download on the host's browser.
      let pool: ReturnType<typeof prepareMatchPool> = [];
      if (!remote) {
        const { catalog } = await loadWordCatalog();
        if (cancelled) return;
        const minNeeded = Math.max(12, players.length * rules.rounds * 3);
        pool = prepareMatchPool(catalog, rules, minNeeded);
      }
      if (cancelled) return;

      const randomWord = new Uint32Array(1);
      let deadlineTimer: number | undefined;
      let scheduledAt: number | null = null;
      let heartbeatTimer: number | undefined;
      let localPlayers: PlayerRow[] = [];
      let endedNotified = false;
      let viewedMatch = "";

      const scheduleDeadline = () => {
        if (cancelled || !runtime.state || veDoanTuRules.mode !== "turn-based") return;
        const nextAt = veDoanTuRules.getNextDeadline?.(runtime.state) ?? null;
        if (scheduledAt === nextAt) return;
        scheduledAt = nextAt;
        window.clearTimeout(deadlineTimer);
        if (nextAt == null) return;
        const delay = Math.max(15, Math.ceil(nextAt - performance.now()));
        deadlineTimer = window.setTimeout(() => {
          scheduledAt = null;
          const now = performance.now();
          if (now < nextAt) scheduleDeadline();
          else runtime.step(0, now);
        }, delay);
      };

      const viewSync = createViewSync((action) => runtime.dispatch(action));
      const runtime = createGameRuntime({
        group: { game: "ve-doan-tu", settings: rules },
        rules: veDoanTuRules,
        // Ink and chat contain every item since each guest's last ACK.
        // A newer view can supersede an unsent one on a slow channel.
        replaceable: "cumulative",
        mode,
        players,
        playerId,
        sessionId,
        matchId,
        transport,
        settings: {
          rules,
          pool,
          now: () => performance.now(),
          connected: mode === "host" ? () => connectedRef.current?.() ?? players : undefined,
          roundPlayers: mode === "host" ? () => {
            const roster = roundPlayersRef.current?.() ?? players;
            runtime.setPlayers(roster);
            return roster;
          } : undefined,
          onWordUsed: (entry) => {
            markWordUsed(entryId(entry), Date.now());
          },
        },
        random: () => crypto.getRandomValues(randomWord)[0] / 2 ** 32,
        onView(view) {
          if (cancelled) return;
          if(view.matchId!==viewedMatch){
            viewedMatch=view.matchId;
            endedNotified=false;localPlayers=[];
          }

          if (view.players) {
            localPlayers = view.players;
          }

          const { ops: localOps, log: localLog } = viewSync.receive(view);

          if (view.phase === "final" && !endedNotified) {
            endedNotified = true;
            matchEndRef.current?.();
          }

          // Keep host's local played-words log updated even when running on Cloudflare Group Server
          if (mode === "host" && serverHosted && view.phase === "reveal" && view.word) {
            markWordUsed(entryId({ t: view.word }), Date.now());
          }

          // The word becomes public here. Later snapshots may complete the ink.
          if ((view.phase === "reveal" || view.phase === "final") && view.word && localOps.length) {
            saveDrawing({
              matchId: view.matchId,
              order: view.turn,
              mode: "classic",
              group: view.round,
              groupLabel: `Vòng ${view.round}`,
              word: view.word,
              drawer: localPlayers.find((p) => p.id === view.drawerId)?.name ?? "Người chơi",
              ops: localOps,
            });
          }

          if (!remote) queueMicrotask(scheduleDeadline);

          setClient({
            view,
            players: localPlayers,
            ops: localOps,
            log: localLog,
            receivedAt: performance.now(),
          });
        },
      });

      dispatchRef.current = runtime.dispatch;
      restartRef.current = runtime.restart;

      // 1-second host heartbeat for disconnect reconciliation & unacked delta re-delivery (P2P host only)
      if (mode === "host" && runtime.state) {
        heartbeatTimer = window.setInterval(() => {
          if (!runtime.state || runtime.state.phase === "final") return;
          const now = performance.now();
          if (checkDisconnects(runtime.state, now)) runtime.publish();
          else if (runtime.state.phaseEndsAt !== null && now >= runtime.state.phaseEndsAt) runtime.step(0, now);
          else runtime.publish();
        }, 1000);
      }

      dispose = () => {
        viewSync.dispose();
        window.clearTimeout(deadlineTimer);
        window.clearInterval(heartbeatTimer);
        runtime.dispose();
      };
    })();

    return () => {
      cancelled = true;
      dispose?.();
      dispatchRef.current = null;
      restartRef.current = undefined;
    };
  }, [mode, players, playerId, sessionId, matchId, transport, rulesConfig]);

  const secondsLeft = useCountdown(client?.view.endsInMs ?? null, client?.receivedAt ?? 0);

  useMatchSounds(client?.view.matchId, client?.view.phase, client?.view.turn, secondsLeft, playerId, client?.log);

  const emitOps = useCallback((ops: Op[]) => {
    dispatchRef.current?.({ type: "op", ops });
  }, []);

  const handlePick = useCallback((index: number) => {
    dispatchRef.current?.({ type: "pick", index });
  }, []);

  const handleGuess = useCallback((text: string) => {
    dispatchRef.current?.({ type: "guess", text });
  }, []);

  if (!client) {
    return <Desk busy><div className={styles.loading}>Đang trải giấy, gọt bút…</div></Desk>;
  }

  const { view, players: rows, ops, log } = client;
  const isDrawer = view.drawerId === playerId;
  const selfRow = rows.find((p) => p.id === playerId);
  const drawerName = rows.find((p) => p.id === view.drawerId)?.name ?? "Người chơi";
  const rules = normalizeSettings(rulesConfig);
  const totalSeconds =
    view.phase === "picking"
      ? rules.pickSeconds
      : view.phase === "drawing"
        ? rules.drawSeconds
        : 6;

  return (
    <Desk>
      <MatchHeader matchId={view.matchId} onExit={onExit} onOpenLounge={onOpenLounge}
        timer={<TimerBox secondsLeft={secondsLeft} totalSeconds={totalSeconds} warn={view.phase === "drawing"} />}>
        <WordHeadline view={view} isDrawer={isDrawer} />
      </MatchHeader>

      <div className={`${styles.workspace} ${styles.withRoster}`}>
        <aside className={styles.roster}>
          <PlayerSidebar awayPlayerIds={awayPlayerIds} players={rows} drawerId={view.drawerId} selfId={playerId} />
        </aside>

        <div className={styles.stage}>
          <Whiteboard
            key={view.matchId + ":" + view.turn}
            ops={ops}
            canDraw={view.phase === "drawing" && isDrawer}
            onEmitOps={emitOps}
            status={view.phase !== "drawing" || isDrawer ? "" : selfRow?.guessed ? "Chuẩn rồi! Chờ mọi người đoán nốt." : `${drawerName} đang vẽ. Bạn đoán ra chưa?`}
          />

          {view.phase === "picking" && (
            <WordPickerOverlay
              choices={view.choices}
              drawerName={drawerName}
              onPick={handlePick}
            />
          )}

          {view.phase === "reveal" && (
            <TurnSummaryOverlay
              word={view.word}
              players={rows}
              drawerId={view.drawerId}
            />
          )}

          {view.phase === "final" && (
            <FinalPodiumOverlay
              players={rows}
              abortedReason={view.abortedReason}
              actions={
                <MatchEndActions
                  onNextRound={onNextRound && (() => onNextRound(restartRef.current))}
                  onOpenLounge={onOpenLounge}
                  onExit={onExit}
                />
              }
            />
          )}
        </div>

        <aside className={styles.side}>
          <GuessPanel
            log={log}
            phase={view.phase}
            isDrawer={isDrawer}
            hasSolved={Boolean(selfRow?.guessed)}
            onSubmitGuess={handleGuess}
          />
        </aside>
      </div>
    </Desk>
  );
}
