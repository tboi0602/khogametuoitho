"use client";

import { useEffect, useState } from "react";
import { Images } from "@phosphor-icons/react";
import { GalleryDialog } from "./GalleryDialog";
import { pruneGallery } from "./gallery-store";
import theme from "../theme/theme.module.css";
import styles from "./gallery.module.css";

/** `matchId` marks the match being played, so it opens on the current drawings. */
export function GalleryButton({ matchId }: { matchId?: string }) {
  const [open, setOpen] = useState(false);
  // Present in the lobby and in every match, so each visit checks expiry.
  useEffect(() => { void pruneGallery(); }, []);
  return (
    <>
      <button type="button" className={`${theme.onMat} ${styles.trigger} ${matchId ? styles.inMatch : ""}`} onClick={() => setOpen(true)}
        aria-label="Tranh đã vẽ" title="Xem lại tranh đã vẽ">
        <Images size={18} weight="bold" aria-hidden="true" />
        <span>Tranh đã vẽ</span>
      </button>
      {open && <GalleryDialog matchId={matchId} onClose={() => setOpen(false)} />}
    </>
  );
}
