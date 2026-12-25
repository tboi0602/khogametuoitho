"use client";

import { AudioControls } from "../audio/AudioControls";
import { GalleryButton } from "../gallery/GalleryButton";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react";
import type { EntryProps } from "@/core/game/client";
import { Desk } from "../theme/Desk";
import theme from "../theme/theme.module.css";
import { ScribblePad } from "./ScribblePad";
import styles from "./entry.module.css";

/** Name, then open a room or join one. Replaces the site's setup page. */
export default function EntryScreen({
  name, onName, remember, onRemember, code, onCode, invited, connecting, connectionFailed, error, open, notice, onCreate, onJoin,
}: EntryProps) {
  const join = (
    <form className={styles.join} onSubmit={(e) => { e.preventDefault(); onJoin(); }}>
      <label htmlFor="ve-room-code">{invited ? "Mã phòng bạn được mời" : "Có mã phòng rồi?"}</label>
      <div>
        <input id="ve-room-code" className={`${theme.input} ${styles.code}`} value={code} onChange={(e) => onCode(e.target.value)}
          maxLength={4} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="0427" required />
        <button type="submit" className={invited ? theme.main : theme.button} disabled={!open || connecting}>Vào phòng</button>
      </div>
    </form>
  );
  const create = (
    <button type="button" className={invited ? theme.button : theme.main} disabled={!open || connecting} onClick={onCreate}>
      Tạo phòng mới
    </button>
  );
  return (
    <Desk className={styles.page}>
      <header className={styles.tools}>
        <Link href="/games/ve-doan-tu/" className={theme.onMat}><ArrowLeft size={18} weight="bold" aria-hidden="true" /> Thoát</Link>
        <AudioControls />
        <GalleryButton />
      </header>
      <div className={styles.table}>
        <ScribblePad />
        <section className={`${theme.paper} ${styles.form}`} aria-label="Vào phòng chơi">
          {error && <div className={styles.error} role="alert">{connectionFailed && <strong>Chưa kết nối được</strong>}<span>{error}</span></div>}
          <label className={styles.name}>
            <span>Tên của bạn</span>
            <input className={theme.input} value={name} onChange={(e) => onName(e.target.value)} maxLength={24}
              autoComplete="nickname" placeholder="Ví dụ: Minh" />
          </label>
          <label className={styles.remember}>
            <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} /> Nhớ tên trên máy này
          </label>
          {invited ? <>{join}{create}</> : <>{create}{join}</>}
          <p className={styles.status} role="status">
            {connecting ? "Đang nối vào phòng…" : notice ?? (open ? "" : "Game đang tạm khoá phòng online.")}
          </p>
        </section>
      </div>
    </Desk>
  );
}
