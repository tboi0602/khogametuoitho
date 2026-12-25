"use client";

import { useEffect, useRef, useState } from "react";
import { DownloadSimple, Trash, X } from "@phosphor-icons/react";
import { loadAccountDrawings } from "@/core/account/drawings";
import { readState } from "@/core/account/local-state";
import { DrawingCanvas } from "../drawing/DrawingCanvas";
import { StitchedCanvas } from "../drawing/StitchedCanvas";
import { ShowButtons, useShowExport } from "../export/ShowExport";
import { gallerySlides } from "./gallery-slides";
import { saveAlbumImage } from "../export/album-image";
import { listDrawings, subscribeGallery } from "./gallery-store";
import { groupByMatch, type DrawingRecord } from "./records";
import { CANVAS_HEIGHT } from "../../logic/canvas-ops";
import { MatchPicker } from "./MatchPicker";
import { DeleteConfirmation } from "./DeleteConfirmation";
import styles from "./gallery.module.css";

export function GalleryDialog({ matchId, onClose }: { matchId?: string; onClose: () => void }) {
  const job = useShowExport();
  const dialog = useRef<HTMLDialogElement>(null);
  const [records, setRecords] = useState<DrawingRecord[] | null>(null);
  const [pickedMatch, setPickedMatch] = useState<string | null>(null);
  const [pickedGroup, setPickedGroup] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [account] = useState(() => readState()?.profile.username);
  const [target, setTarget] = useState<DrawingRecord | "all" | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => void listDrawings().then((next) => { if (alive) setRecords(next); });
    const stop = subscribeGallery(refresh);
    refresh();
    void loadAccountDrawings().catch(() => false).then((complete) => {
      if (alive && !complete) setError("Chưa tải hết tranh trong tài khoản. Đóng rồi mở lại để thử tiếp.");
    });
    return () => { alive = false; stop(); };
  }, []);
  useEffect(() => {
    // Removing the element closes it. Closing here would report a dismissal.
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const matches = groupByMatch(records ?? []);
  const match = matches.find((m) => m.matchId === pickedMatch) ?? matches.find((m) => m.matchId === matchId) ?? matches[0];
  const group = match?.groups.find((g) => g.key === pickedGroup) ?? match?.groups.at(-1);

  const save = async (record: DrawingRecord) => {
    setError("");
    try {
      await saveAlbumImage([[
        { kind: "text", heading: record.groupLabel, text: record.word },
        { kind: "drawing", heading: `${record.drawer} vẽ`, parts: record.parts ?? [record.ops], partHeight: record.partHeight },
      ]], record.word);
    } catch {
      setError("Chưa lưu được ảnh. Hãy thử lại.");
    }
  };

  return (
    <>
      <dialog ref={dialog} className={styles.dialog} aria-label="Tranh đã vẽ" onClose={onClose}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className={styles.panel}>
          <header className={styles.header}>
            <h2>Tranh đã vẽ</h2>
            {records && records.length > 0 && <button type="button" className={styles.danger} onClick={() => setTarget("all")}>
              <Trash size={17} weight="bold" /> Xóa tất cả
            </button>}
            <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Đóng"><X size={18} weight="bold" /></button>
          </header>
          {!records ? <p className={styles.note}>Đang mở kho tranh…</p> : !match || !group ? (
            <p className={styles.note}>Chưa có tranh nào. Chơi một ván, tranh sẽ tự nằm ở đây.</p>
          ) : (
            <>
              {matches.length > 1 && (
                <MatchPicker matches={matches} selected={match} current={matchId}
                  onPick={id => { if (job.progress === null) job.setMessage(""); setPickedMatch(id); setPickedGroup(null); }} />
              )}
              <div className={styles.tabs} role="group" aria-label={match.mode === "classic" ? "Chọn vòng" : "Chọn chuỗi"}>
                {match.groups.map((g) => (
                  <button key={g.key} type="button" aria-pressed={g.key === group.key}
                    onClick={() => { if (job.progress === null) job.setMessage(""); setPickedMatch(match.matchId); setPickedGroup(g.key); }}>{g.label}</button>
                ))}
              </div>
              {(match.mode !== "classic" || job.progress !== null) && (
                <div className={styles.exports}>
                  <ShowButtons job={job} slides={gallerySlides(group.drawings)} title={group.label} />
                  {job.message && <span role="status">{job.message}</span>}
                </div>
              )}
              <ul className={styles.grid}>
                {group.drawings.map((record) => (
                  <li key={record.id} className={styles.card}>
                    <button type="button" className={`${styles.iconBtn} ${styles.remove}`} onClick={() => setTarget(record)}
                      aria-label={`Xóa tranh ${record.word}`} title="Xóa tranh"><Trash size={18} weight="bold" /></button>
                    {record.parts
                      ? <StitchedCanvas height={record.partHeight ?? CANVAS_HEIGHT} parts={record.parts} label={`${record.word}, ${record.drawer} vẽ`} />
                      : <DrawingCanvas ops={record.ops} label={`${record.word}, ${record.drawer} vẽ`} />}
                    <div className={styles.caption}>
                      <div>
                        <strong>{record.word}</strong>
                        <span>{record.drawer} vẽ{record.guess ? ` · được đoán là “${record.guess}”` : ""}</span>
                      </div>
                      <button type="button" className={styles.iconBtn} onClick={() => void save(record)}
                        aria-label={`Lưu ảnh ${record.word}`} title="Lưu ảnh"><DownloadSimple size={18} weight="bold" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {error && <p role="status" className={styles.note}>{error}</p>}
          <p className={styles.note}>{account
            ? "Tranh được lưu vào tài khoản của bạn. Bản trên trình duyệt tự dọn sau 3 ngày bạn không chơi."
            : "Tranh chỉ nằm trên trình duyệt này và tự xoá sau 3 ngày bạn không chơi. Đăng nhập để giữ lại."}</p>
        </div>
      </dialog>
    {target && <DeleteConfirmation target={target} account={account} onClose={() => setTarget(null)} />}
    </>
  );
}
