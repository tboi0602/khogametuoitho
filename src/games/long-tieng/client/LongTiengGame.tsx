"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, House } from "@phosphor-icons/react";
import type { GameViewProps } from "@/core/game/client";
import { createGameRuntime } from "@/core/game/runtime";
import { seededRandom } from "../logic/assign";
import { longTiengRules } from "../logic/rules";
import type { DubAction, DubView } from "../logic/types";
import { PlayerList } from "./components/PlayerList";
import { PermissionBar } from "./components/PermissionBar";
import { usePermissions } from "./components/use-permissions";
import { PackEditor } from "./pack/PackEditor";
import { PackWaiting } from "./pack/PackWaiting";
import { RecordBooth } from "./booth/RecordBooth";
import { ResultScreen } from "./result/ResultScreen";
import styles from "./game.module.css";

const STEPS = [["pack", "Chuẩn bị clip"], ["record", "Thu giọng"], ["result", "Xem thành phẩm"]] as const;

export default function LongTiengGame({ mode, players, playerId, sessionId, matchId, seed, transport, onExit, onOpenLounge, connectedPlayerIds }: GameViewProps<unknown>) {
  const [view, setView] = useState<DubView | null>(null);
  const runtime = useRef<{ dispatch(action: DubAction): void } | null>(null);
  useEffect(() => {
    const live = createGameRuntime({
      rules: longTiengRules, mode, players, playerId, sessionId, matchId, transport,
      settings: { hostId: playerId }, random: seededRandom(seed), replaceable: "cumulative", onView: setView,
    });
    runtime.current = live;
    return () => { live.dispose(); runtime.current = null; };
  }, [mode, players, playerId, sessionId, matchId, transport, seed]);
  const dispatch = useCallback((action: DubAction) => runtime.current?.dispatch(action), []);
  const host = !!view && view.hostId === playerId;
  const permissions = usePermissions();
  // Tell the room, so the host sees who can record before starting.
  const micOk = permissions.mic === "allowed";
  const known = permissions.mic !== "checking" && permissions.mic !== "ask";
  const reported = view?.ready?.[playerId];
  useEffect(() => { if (view && known && reported !== micOk) dispatch({ type: "ready", mic: micOk }); }, [view, known, reported, micOk, dispatch]);
  const online = connectedPlayerIds ?? players.map(p => p.id);
  return <main className={styles.game}>
    <header className={styles.header}>
      <button onClick={onExit}><ArrowLeft size={19} /> Rời phòng</button>
      {onOpenLounge && <button onClick={onOpenLounge}><House size={19} /> Về sảnh · Cấu hình</button>}
      <h1>Lồng Tiếng {view && view.round > 1 && <span>lượt {view.round}</span>}</h1>
      <ol className={styles.steps} aria-label="Các bước">
        {STEPS.map(([id, label], index) => <li key={id} aria-current={view?.phase === id ? "step" : undefined}><b>{index + 1}</b>{label}</li>)}
      </ol>
    </header>
    <div className={styles.layout}>
      <section className={styles.main}>
        <PermissionBar {...permissions} />
        {!view ? <p className={styles.waiting}>Đang nối vào phòng…</p>
          : view.phase === "pack" ? (host ? <PackEditor view={view} dispatch={dispatch} /> : <PackWaiting view={view} />)
          : view.phase === "record" ? <RecordBooth view={view} playerId={playerId} host={host} online={online} dispatch={dispatch} />
          : <ResultScreen view={view} host={host} dispatch={dispatch} />}
      </section>
      <aside className={styles.side}>{view && <PlayerList view={view} online={online} />}</aside>
    </div>
  </main>;
}
