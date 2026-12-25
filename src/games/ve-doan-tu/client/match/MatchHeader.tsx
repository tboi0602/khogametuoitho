"use client";

import type { ReactNode } from "react";
import { House, SignOut } from "@phosphor-icons/react";
import { AudioControls } from "../audio/AudioControls";
import { GalleryButton } from "../gallery/GalleryButton";
import theme from "../theme/theme.module.css";
import styles from "./match.module.css";

/** Leave, lobby and drawings on the left; what matters now in the middle; the clock on the right. */
export function MatchHeader({ matchId, onExit, onOpenLounge, timer, children }: {
  matchId: string;
  onExit: () => void;
  onOpenLounge?: () => void;
  timer: ReactNode;
  children: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.controls}>
        <button type="button" className={theme.onMat} onClick={onExit} aria-label="Rời phòng" title="Rời phòng">
          <SignOut size={18} weight="bold" aria-hidden="true" /><span>Rời</span>
        </button>
        {onOpenLounge && (
          <button type="button" className={theme.onMat} onClick={onOpenLounge} aria-label="Dừng ván, về sảnh" title="Dừng ván, đưa cả phòng về sảnh">
            <House size={18} weight="bold" aria-hidden="true" /><span>Về sảnh</span>
          </button>
        )}
        <GalleryButton matchId={matchId} />
        <AudioControls />
      </div>
      <div className={styles.headline}>{children}</div>
      <div className={styles.clock}>{timer}</div>
    </header>
  );
}
