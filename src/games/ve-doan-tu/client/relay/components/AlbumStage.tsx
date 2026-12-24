"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FilmStrip, Image as ImageIcon } from "@phosphor-icons/react";
import type { Op } from "../../../logic/canvas-ops";
import type { RecapChain } from "../../../logic/relay/types";
import { saveAlbumImage } from "../../export/album-image";
import { saveAlbumVideo, videoFormat, videoSeconds } from "../../export/album-video";
import { chainSlides } from "../../export/slides";
import styles from "../relay.module.css";
import { ChainStrip } from "./ChainStrip";

const ALL = -1;

export function AlbumStage({ chains, drawings, nameOf, abortedReason, actions }: {
  chains: readonly RecapChain[];
  drawings: ReadonlyMap<string, readonly Op[]>;
  nameOf: (id: string) => string;
  abortedReason: string | null;
  actions: ReactNode;
}) {
  const [picked, setPicked] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const recording = useRef<AbortController | null>(null);
  useEffect(() => () => recording.current?.abort(), []);

  const filled = chains.filter((chain) => chain.entries.length > 0);
  const visible = picked === ALL ? filled : filled.slice(picked, picked + 1);
  const ready = visible.length > 0 && visible.every((chain) => chain.entries.every((e) =>
    e.kind === "text" || (drawings.get(e.id)?.length ?? 0) >= e.total));
  const columns = visible.map((chain) => chainSlides(chain, nameOf, (id) => drawings.get(id) ?? []));
  const title = picked === ALL ? "tam-sao-that-ban" : `tu-cua-${nameOf(visible[0]?.ownerId ?? "")}`;
  const canRecord = videoFormat() !== null;
  const busy = saving || progress !== null;

  const saveImage = async () => {
    setMessage("");
    setSaving(true);
    try {
      await saveAlbumImage(columns, title);
      setMessage("Đã lưu ảnh.");
    } catch {
      setMessage("Chưa lưu được ảnh. Hãy thử lại.");
    } finally {
      setSaving(false);
    }
  };
  const saveVideo = async () => {
    const controller = new AbortController();
    recording.current = controller;
    setMessage("");
    setProgress(0);
    try {
      await saveAlbumVideo(columns.flat(), title, controller.signal, setProgress);
      setMessage("Đã lưu video.");
    } catch {
      if (!controller.signal.aborted) setMessage("Chưa lưu được video. Bạn vẫn có thể lưu ảnh.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <section className={styles.album}>
      <h1>{abortedReason ? "Trận đấu tạm dừng" : "Album tam sao thất bản"}</h1>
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
            <button type="button" className="button secondary" disabled={!ready || busy} onClick={() => void saveImage()}>
              <ImageIcon size={20} weight="bold" aria-hidden="true" /> {saving ? "Đang tạo ảnh…" : "Lưu ảnh"}
            </button>
            {canRecord && (progress === null ? (
              <button type="button" className="button secondary" disabled={!ready || busy} onClick={() => void saveVideo()}>
                <FilmStrip size={20} weight="bold" aria-hidden="true" /> Lưu video ({videoSeconds(columns.flat())}s)
              </button>
            ) : (
              <button type="button" className="button secondary" onClick={() => recording.current?.abort()}>
                Đang quay {Math.round(progress * 100)}% · Huỷ
              </button>
            ))}
          </div>
          <p className={styles.status} role="status">
            {progress !== null ? "Giữ tab này mở cho đến khi quay xong." : !ready ? "Đang tải tranh…" : message}
          </p>
        </>
      )}
      {actions}
      <div className={styles.columns}>
        {visible.map((chain) => <ChainStrip key={chain.ownerId} chain={chain} drawings={drawings} nameOf={nameOf} />)}
      </div>
    </section>
  );
}
