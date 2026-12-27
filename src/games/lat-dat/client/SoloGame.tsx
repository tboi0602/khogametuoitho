"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { arenas, type SoloConfig } from "../logic/mode";
import type { LatDatOptions } from "./options";
import { startSolo } from "./solo-session";
import type { Quality } from "./rendering/quality";
import PauseMenu from "./components/PauseMenu";
import { ArtifactLockModal } from "./components/ArtifactLockModal";
import { PaintingStudio } from "./components/PaintingStudio";
import { PhotoCaptureModal } from "./components/PhotoCaptureModal";
import PerfOverlay from "./components/PerfOverlay";
import { SoloHud, hudState, type Hud } from "./components/SoloHud";
import s from "./game.module.css";
import ui from "./components/solo.module.css";
import { MatchLoading } from "./components/MatchLoading";

export default function SoloGame(props: GameViewProps<LatDatOptions> & { solo: SoloConfig }) {
  // Lobby rerenders may recreate the same config object. Restart only for a real rule change.
  const ruleKey = JSON.stringify(props.solo);
  const { map, minSimilarity } = props.solo;
  const {
    mode,
    matchId,
    playerId,
    onOpenLounge,
    onExit,
  } = props;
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
      live.current.solo,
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
  }, [ruleKey, matchId, playerId]);
  const stats = useCallback(() => session.current?.stats() ?? null, []);
  const name = arenas.find((a) => a.id === map)!.name;
  const photoOpen = hud?.museum?.photoOpen ?? -1;
  const painting = hud?.museum?.painting ?? -1;
  const artifactOpen = hud?.museum?.artifactOpen ?? -1;
  const inHeistModal = photoOpen >= 0 || painting >= 0 || artifactOpen >= 0;
  const postRoundLive = started && !!hud?.museum && hud.phase === "done";
  const isGuest = mode === "guest";
  const waitingForHost = isGuest && (!hud || hud.phase === "loading");
  // Once the host starts an online match, guests jump straight into the live screen and click once to lock pointer.
  const guestAutoEntered = isGuest && !started && !!hud && hud.phase !== "loading";
  return (
    <div
      className={s.shell}
      data-playing={locked}
      onClick={() => {
        if (guestAutoEntered && !locked && !inHeistModal) {
          session.current?.resume();
          setStarted(true);
        }
      }}
    >
      <canvas ref={canvas} className={s.canvas} />
      <canvas ref={overlay} className={ui.effects} aria-hidden="true" />
      {quality && !error && hud && <SoloHud hud={hud} self={playerId} />}
      {guestAutoEntered && !locked && !inHeistModal && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 28,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "10px 20px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.86)",
            color: "#fff",
            fontWeight: 800,
            fontSize: 15,
            boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
            pointerEvents: "none",
            zIndex: 25,
          }}
        >
          Trận đã bắt đầu! Nhấp vào màn hình để khóa chuột &amp; điều khiển
        </div>
      )}
      {locked && !inHeistModal && !hud?.spectator && !hud?.respawn && (!hud?.garden || hud.guarding) && (
        <span className={s.crosshair} />
      )}
      {photoOpen >= 0 && (
        <PhotoCaptureModal
          key={`photo-${photoOpen}`}
          artworkId={photoOpen}
          onCaptured={() => session.current?.completePhoto(photoOpen)}
          onCancel={() => session.current?.cancelPainting()}
        />
      )}
      {artifactOpen >= 0 && (
        <ArtifactLockModal
          key={`artifact-${artifactOpen}`}
          artworkId={artifactOpen}
          onUnlocked={() => session.current?.completeArtifact(artifactOpen)}
          onTrip={() => session.current?.tripArtifact(artifactOpen)}
          onCancel={() => session.current?.cancelPainting()}
        />
      )}
      {painting >= 0 && (
        <PaintingStudio
          key={painting}
          artworkId={painting}
          minSimilarity={hud?.museum?.minSimilarity ?? minSimilarity ?? 30}
          onPaste={(pixels) => session.current?.pastePainting(painting, pixels)}
          onCancel={() => session.current?.cancelPainting()}
        />
      )}
      {!quality || error ? (
        <MatchLoading map={map} error={error} onExit={onExit} />
      ) : (
        !locked &&
        !inHeistModal &&
        !postRoundLive &&
        !guestAutoEntered && (
          <PauseMenu
            train={map === "coal-express"}
            orchard={map === "mango-orchard"}
            museum={map === "museum-heist"}
            bomb={map === "bomb-tag"}
            waitingForHost={waitingForHost}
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
              if (waitingForHost) return;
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
