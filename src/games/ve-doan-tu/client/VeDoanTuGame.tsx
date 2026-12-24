"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { usesPairServer } from "@/core/network/pair-runtime";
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
import { PlayerSidebar } from "./components/PlayerSidebar";
import { TopBar } from "./components/TopBar";
import { Whiteboard } from "./drawing/Whiteboard";
import styles from "./layout.module.css";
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
  getRoundPlayers,
  onExit,
  onMatchEnd,
  onNextRound,
}: GameViewProps<unknown>) {
  const [client, setClient] = useState<ClientState | null>(null);
  const [nowTick, setNowTick] = useState(0);
  const [rematchError, setRematchError] = useState("");
  const [rematchPending, setRematchPending] = useState(false);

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
    const serverHosted = mode !== "local" && usesPairServer("ve-doan-tu", players.length);

    void (async () => {
      // The server already owns its word bank. Do not delay every rematch with
      // an unrelated manifest download on the host's browser.
      let pool: ReturnType<typeof prepareMatchPool> = [];
      if (mode !== "guest" && !serverHosted) {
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

          if (mode !== "guest" && !serverHosted) queueMicrotask(scheduleDeadline);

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

  // Smooth local countdown synced from snapshot `endsInMs`
  const hasTimer = client !== null && client.view.endsInMs !== null;
  useEffect(() => {
    if (!hasTimer) return;
    const id = window.setInterval(() => setNowTick(performance.now()), 250);
    return () => window.clearInterval(id);
  }, [hasTimer]);

  const secondsLeft =
    client && client.view.endsInMs !== null
      ? Math.max(
          0,
          Math.ceil(
            (client.view.endsInMs - Math.max(0, nowTick - client.receivedAt)) / 1000,
          ),
        )
      : null;

  const emitOps = useCallback((ops: Op[]) => {
    dispatchRef.current?.({ type: "op", ops });
  }, []);

  const handlePick = useCallback((index: number) => {
    dispatchRef.current?.({ type: "pick", index });
  }, []);

  const handleGuess = useCallback((text: string) => {
    dispatchRef.current?.({ type: "guess", text });
  }, []);

  const handleNextRound = useCallback(async () => {
    if (!onNextRound || rematchPending) return;
    setRematchError("");
    setRematchPending(true);
    try {
      const ok = await onNextRound(restartRef.current);
      if (!ok) setRematchError("Không thể bắt đầu ván mới. Kiểm tra lại số người trong phòng.");
    } catch {
      setRematchError("Chưa thể bắt đầu ván mới. Hãy thử lại; phòng vẫn được giữ nguyên.");
    } finally {
      setRematchPending(false);
    }
  }, [onNextRound, rematchPending]);

  if (!client) {
    return (
      <main className="play-page">
        <div className={styles.loadingState}>Đang chuẩn bị bảng vẽ và kho từ…</div>
      </main>
    );
  }

  const { view, players: rows, ops, log } = client;
  const isDrawer = view.drawerId === playerId;
  const selfRow = rows.find((p) => p.id === playerId);
  const drawerRow = rows.find((p) => p.id === view.drawerId);
  const rules = normalizeSettings(rulesConfig);
  const totalSeconds =
    view.phase === "picking"
      ? rules.pickSeconds
      : view.phase === "drawing"
        ? rules.drawSeconds
        : 6;

  return (
    <main className={styles.shell}>
      <TopBar
        phase={view.phase}
        round={view.round}
        rounds={view.rounds}
        turn={view.turn}
        turns={view.turns}
        category={view.category}
        word={view.word}
        mask={view.mask}
        secondsLeft={secondsLeft}
        totalSeconds={totalSeconds}
        isDrawer={isDrawer}
        onExit={onExit}
      />

      <div className={styles.workspace}>
        <PlayerSidebar players={rows} drawerId={view.drawerId} selfId={playerId} />

        <div className={styles.stageWrap}>
          <Whiteboard
            key={view.matchId + ":" + view.turn}
            ops={ops}
            canDraw={view.phase === "drawing" && isDrawer}
            drawerName={drawerRow?.name ?? "Người chơi"}
            onEmitOps={emitOps}
          />

          {view.phase === "picking" && (
            <WordPickerOverlay
              choices={view.choices}
              drawerName={drawerRow?.name ?? "Người chơi"}
              secondsLeft={secondsLeft}
              onPick={handlePick}
            />
          )}

          {view.phase === "reveal" && (
            <TurnSummaryOverlay
              word={view.word}
              players={rows}
              drawerId={view.drawerId}
              secondsLeft={secondsLeft}
            />
          )}

          {view.phase === "final" && (
            <FinalPodiumOverlay
              players={rows}
              abortedReason={view.abortedReason}
              onNextRound={onNextRound ? handleNextRound : undefined}
              rematchError={rematchError}
              rematchPending={rematchPending}
              onExit={onExit}
            />
          )}
        </div>

        <GuessPanel
          log={log}
          phase={view.phase}
          isDrawer={isDrawer}
          hasSolved={Boolean(selfRow?.guessed)}
          onSubmitGuess={handleGuess}
        />
      </div>
    </main>
  );
}
