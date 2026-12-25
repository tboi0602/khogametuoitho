"use client";

import { useState, type ReactNode } from "react";
import { Image as ImageIcon } from "@phosphor-icons/react";
import type { Op } from "../../../logic/canvas-ops";
import type { RecapChain } from "../../../logic/relay/types";
import type { GameMode } from "../../../logic/types";
import { saveAlbumImage } from "../../export/album-image";
import { ShowButtons, type ShowExport } from "../../export/ShowExport";
import { slidesFor } from "../../export/slides";
import theme from "../../theme/theme.module.css";
import styles from "../relay.module.css";
import { ChainStrip } from "./ChainStrip";
import { StitchedPicture } from "./StitchedPicture";

const ALL = -1;

export function AlbumStage({ job, mode, chains, drawings, nameOf, abortedReason, actions }: {
  job: ShowExport;
  mode: GameMode;
  chains: readonly RecapChain[];
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
  abortedReason: string | null;
  actions: ReactNode;
}) {
  const [picked, setPicked] = useState(mode === "stitch" ? ALL : 0);
  const [saving, setSaving] = useState(false);
  const { progress, message, setMessage } = job;

  const filled = chains.filter((chain) => chain.entries.length > 0);
  const visible = picked === ALL ? filled : filled.slice(picked, picked + 1);
  const ready = visible.length > 0 && visible.every((chain) => chain.entries.every((e) =>
    e.kind === "text" || (drawings.get(e.id)?.length ?? 0) >= e.total));
  const slides = (video: boolean) => visible.map((chain) => slidesFor(mode, chain, nameOf, (id) => drawings.get(id) ?? [], video));
  const title = picked === ALL ? mode === "stitch" ? "ve-noi-tiep" : "tam-sao-that-ban" : `tu-cua-${nameOf(visible[0]?.ownerId ?? "")}`;
  const busy = saving || progress !== null;

  const saveImage = async () => {
    setMessage("");
    setSaving(true);
    try {
      await saveAlbumImage(slides(false), title);
      setMessage("Đã lưu ảnh.");
    } catch {
      setMessage("Chưa lưu được ảnh. Hãy thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.album}>
      <h1>{abortedReason ? "Ván đấu dừng giữa chừng" : mode === "stitch" ? "Tranh cả nhóm vừa vẽ" : "Từ đã biến thành gì?"}</h1>
      {abortedReason && <p className={styles.status}>{abortedReason}</p>}
      {filled.length > 0 && (
        <>
          <div className={styles.tabs} role="group" aria-label="Chọn chuỗi">
            {filled.map((chain, index) => (
              <button key={chain.ownerId} type="button" disabled={busy} aria-pressed={picked === index} onClick={() => setPicked(index)}>
                {nameOf(chain.ownerId)}
              </button>
            ))}
            {filled.length > 1 && (
              <button type="button" disabled={busy} aria-pressed={picked === ALL} onClick={() => setPicked(ALL)}>Tất cả</button>
            )}
          </div>
          <div className={styles.saveRow}>
            <button type="button" className={theme.button} disabled={!ready || busy} onClick={() => void saveImage()}>
              <ImageIcon size={20} weight="bold" aria-hidden="true" /> {saving ? "Đang tạo ảnh…" : "Lưu ảnh"}
            </button>
            <ShowButtons job={job} slides={slides(true).flat()} title={title} disabled={!ready || saving} />
          </div>
          <p className={styles.status} role="status">
            {progress === null && !ready ? "Đang tải tranh…" : message}
          </p>
        </>
      )}
      {actions}
      <div className={styles.columns}>
        {visible.map((chain) => mode === "stitch"
          ? <StitchedPicture key={chain.ownerId} chain={chain} drawings={drawings} nameOf={nameOf} />
          : <ChainStrip key={chain.ownerId} chain={chain} drawings={drawings} nameOf={nameOf} />)}
      </div>
    </section>
  );
}
