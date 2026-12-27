"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Hash, SignIn, Sparkle, User, Users, WifiHigh } from "@phosphor-icons/react";
import type { GameId } from "@/games/catalog";
import { ROOM_ENTRY_THEMES } from "./room-entry-themes";
import styles from "./themed-room-entry.module.css";

type Props = {
  gameId: GameId;
  playersHint: string;
  name: string;
  onName: (value: string) => void;
  remember: boolean;
  onRemember: (value: boolean) => void;
  roomCode: string;
  onRoomCode: (value: string) => void;
  invited: boolean;
  connecting: boolean;
  connectionFailed: boolean;
  error: string;
  open: boolean;
  lockedText: string;
  canCreate: boolean;
  canLocal?: boolean;
  localLabel?: string;
  onCreate: () => void;
  onJoin: () => void;
  onLocal?: () => void;
};

/**
 * Game-themed split-card online room creation & join screen (modeled after Vẽ Đoán Từ's clean EntryScreen).
 * Every game gets its own distinct visual palette, backdrop, artwork card, and atmospheric styling.
 */
export function ThemedRoomEntry({
  gameId,
  playersHint,
  name,
  onName,
  remember,
  onRemember,
  roomCode,
  onRoomCode,
  invited,
  connecting,
  connectionFailed,
  error,
  open,
  lockedText,
  canCreate,
  canLocal,
  localLabel,
  onCreate,
  onJoin,
  onLocal,
}: Props) {
  const theme = ROOM_ENTRY_THEMES[gameId];

  const createBlock = (
    <button
      type="button"
      className={invited ? styles.secondaryCta : styles.primaryCta}
      disabled={!open || !canCreate || connecting}
      onClick={onCreate}
    >
      <WifiHigh size={21} weight="bold" aria-hidden="true" />
      <span>{connecting && !invited ? "Đang tạo phòng…" : theme.createLabel}</span>
    </button>
  );

  const joinBlock = (
    <form
      className={styles.joinSection}
      onSubmit={(event) => {
        event.preventDefault();
        onJoin();
      }}
    >
      <label htmlFor="themed-room-code" className={styles.joinLabel}>
        {invited ? "Mã phòng bạn được mời" : "Có mã phòng rồi?"}
      </label>
      <div className={styles.joinRow}>
        <div className={styles.codeWrap}>
          <Hash size={18} weight="bold" aria-hidden="true" />
          <input
            id="themed-room-code"
            className={styles.codeInput}
            value={roomCode}
            onChange={(event) => onRoomCode(event.target.value)}
            maxLength={4}
            inputMode="numeric"
            pattern="[0-9]{4}"
            autoComplete="off"
            placeholder="0427"
            disabled={!open}
            required
          />
        </div>
        <button
          type="submit"
          className={invited ? styles.primaryCta : styles.joinBtn}
          disabled={!open || !canCreate || connecting || roomCode.length !== 4}
        >
          <SignIn size={19} weight="bold" aria-hidden="true" />
          <span>{connectionFailed && gameId === "lat-dat" ? "Thử lại" : "Vào phòng"}</span>
        </button>
      </div>
    </form>
  );

  return (
    <main className={styles.page} data-game={gameId}>
      <div className={styles.backdropArt} aria-hidden="true" />
      <header className={styles.topBar}>
        <Link href={`/games/${gameId}/`} className={styles.backBtn}>
          <ArrowLeft size={18} weight="bold" aria-hidden="true" />
          <span>Thoát</span>
        </Link>
        <div className={styles.topMeta}>
          <span className={styles.onlineDot} aria-hidden="true" />
          <span>Phòng Online · {playersHint}</span>
        </div>
      </header>

      <div className={styles.stage}>
        {/* Left: Bespoke Game Showcase Card */}
        <section className={styles.heroCard} aria-label={`Giới thiệu ${theme.title}`}>
          <div className={styles.heroTop}>
            <span className={styles.heroBadge}>
              <Sparkle size={14} weight="fill" aria-hidden="true" />
              {theme.badge}
            </span>
            <span className={styles.motifs} aria-hidden="true">
              {theme.motifs.map((m, i) => (
                <i key={i}>{m}</i>
              ))}
            </span>
          </div>

          <div className={styles.coverFrame}>
            <Image
              src={theme.cover}
              alt={theme.title}
              fill
              sizes="(max-width: 820px) 100vw, 420px"
              priority
            />
          </div>

          <div className={styles.heroCopy}>
            <h1>{theme.title}</h1>
            <p>{theme.tagline}</p>
            <div className={styles.chips}>
              {theme.chips.map((chip) => (
                <span key={chip}>{chip}</span>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Clean Unified Room Entry Card */}
        <section className={styles.formCard} aria-label="Tạo hoặc vào phòng online">
          {error && (
            <div className={styles.errorBox} role="alert">
              {connectionFailed && <strong>Chưa kết nối được</strong>}
              <span>{error}</span>
            </div>
          )}

          <label className={styles.field} htmlFor="themed-player-name">
            <span>Tên của bạn</span>
            <div className={styles.inputWrap}>
              <User size={19} weight="bold" aria-hidden="true" />
              <input
                id="themed-player-name"
                value={name}
                onChange={(event) => onName(event.target.value)}
                maxLength={24}
                autoComplete="nickname"
                placeholder="Ví dụ: Minh"
              />
            </div>
          </label>

          <label className={styles.remember}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => onRemember(event.target.checked)}
            />
            <span>Nhớ tên trên máy này</span>
          </label>

          {invited ? (
            <>
              {joinBlock}
              <div className={styles.divider}>
                <span>hoặc</span>
              </div>
              {createBlock}
            </>
          ) : (
            <>
              {createBlock}
              <div className={styles.divider}>
                <span>hoặc</span>
              </div>
              {joinBlock}
            </>
          )}

          {canLocal && onLocal && (
            <button type="button" className={styles.localLink} onClick={onLocal}>
              <Users size={17} weight="bold" aria-hidden="true" />
              <span>{localLabel ?? "Chơi local trên máy này"}</span>
            </button>
          )}

          <p className={styles.status} role="status">
            {connecting ? "Đang nối đường chơi…" : !open ? lockedText : "Kết nối trực tiếp WebRTC · Hỗ trợ TURN khi khác mạng."}
          </p>
        </section>
      </div>
    </main>
  );
}
