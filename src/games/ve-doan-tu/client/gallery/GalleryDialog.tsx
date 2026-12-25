"use client";

import { useEffect, useRef, useState } from "react";
import { DownloadSimple, X } from "@phosphor-icons/react";
import { loadAccountDrawings } from "@/core/account/drawings";
import { readState } from "@/core/account/local-state";
import { DrawingCanvas } from "../drawing/DrawingCanvas";
import { StitchedCanvas } from "../drawing/StitchedCanvas";
import { saveAlbumImage } from "../export/album-image";
import { listDrawings, subscribeGallery } from "./gallery-store";
import { groupByMatch, type DrawingRecord, type MatchGroup } from "./records";
import styles from "./gallery.module.css";

const timeFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const MODE_NAMES = { classic: "Vẽ đoán từ", relay: "Tam sao thất bản", stitch: "Vẽ nối tiếp" };

function matchLabel(match: MatchGroup, current?: string) {
  const name = MODE_NAMES[match.mode];
  return `${match.matchId === current ? "Ván này" : timeFormat.format(match.startedAt)} · ${name}`;
}

export function GalleryDialog({ matchId, onClose }: { matchId?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [records, setRecords] = useState<DrawingRecord[] | null>(null);
  const [pickedMatch, setPickedMatch] = useState<string | null>(null);
  const [pickedGroup, setPickedGroup] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [signedIn] = useState(() => !!readState());

  useEffect(() => {
    let alive = true;
    const refresh = () => void listDrawings().then((next) => { if (alive) setRecords(next); });
    const stop = subscribeGallery(refresh);
    refresh();
    void loadAccountDrawings().then((complete) => {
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
        { kind: "drawing", heading: `${record.drawer} vẽ`, parts: record.parts ?? [record.ops] },
      ]], record.word);
    } catch {
      setError("Chưa lưu được ảnh. Hãy thử lại.");
    }
  };

  return (
    <dialog ref={dialog} className={styles.dialog} aria-label="Tranh đã vẽ" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.panel}>
        <header className={styles.header}>
          <h2>Tranh đã vẽ</h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Đóng"><X size={18} weight="bold" /></button>
        </header>
        {!records ? <p className={styles.note}>Đang mở kho tranh…</p> : !match || !group ? (
          <p className={styles.note}>Chưa có tranh nào. Chơi một ván, tranh sẽ tự nằm ở đây.</p>
        ) : (
          <>
            {matches.length > 1 && (
              <label className={styles.matchPicker}>
                <span>Ván chơi</span>
                <select value={match.matchId} onChange={(e) => { setPickedMatch(e.target.value); setPickedGroup(null); }}>
                  {matches.map((m) => <option key={m.matchId} value={m.matchId}>{matchLabel(m, matchId)}</option>)}
                </select>
              </label>
            )}
            <div className={styles.tabs} role="group" aria-label={match.mode === "classic" ? "Chọn vòng" : "Chọn chuỗi"}>
              {match.groups.map((g) => (
                <button key={g.key} type="button" aria-pressed={g.key === group.key}
                  onClick={() => { setPickedMatch(match.matchId); setPickedGroup(g.key); }}>{g.label}</button>
              ))}
            </div>
            <ul className={styles.grid}>
              {group.drawings.map((record) => (
                <li key={record.id} className={styles.card}>
                  {record.parts
                    ? <StitchedCanvas parts={record.parts} label={`${record.word}, ${record.drawer} vẽ`} />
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
        <p className={styles.note}>{signedIn
          ? "Tranh được lưu vào tài khoản của bạn. Bản trên trình duyệt tự dọn sau 3 ngày bạn không chơi."
          : "Tranh chỉ nằm trên trình duyệt này và tự xoá sau 3 ngày bạn không chơi. Đăng nhập để giữ lại."}</p>
      </div>
    </dialog>
  );
}
