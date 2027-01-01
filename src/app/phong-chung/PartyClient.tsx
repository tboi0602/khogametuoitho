"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Crown, GameController, LinkSimple, SignIn, SignOut, UsersThree } from "@phosphor-icons/react";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import { AnimalPet } from "@/components/avatars/AnimalFigure";
import { policyStatus, usePolicy } from "@/core/release/client";
import { partyGameChoices } from "@/core/party/party-games";
import { PARTY_MAX } from "@/core/party/party-state";
import {
  createParty, endPartyRound, followPartyLaunch, idlePartyView, joinParty, leaveParty, partyView, pickGame,
  rememberedHostCode, startPartyGame, subscribeParty, takePartyLaunch,
} from "@/core/party/party-session";
import { normalizeRoomCode } from "@/core/room/room";
import { playUrl } from "@/core/room/play-url";
import { cleanPlayerName, readPlayerName, subscribePlayerName, writePlayerName } from "@/core/room/player-name";
import { getGame } from "@/games/catalog";
import styles from "./party.module.css";

const emptyName = () => "";

export default function PartyClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invited = normalizeRoomCode(searchParams.get("room") ?? "");
  const view = useSyncExternalStore(subscribeParty, partyView, idlePartyView);
  const policy = usePolicy();
  const savedName = useSyncExternalStore(subscribePlayerName, readPlayerName, emptyName);
  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? savedName;
  const [code, setCode] = useState(invited);
  const [formError, setFormError] = useState("");
  const [copied, setCopied] = useState<"" | "code" | "link">("");
  const started = useRef(false);

  const state = view.state;
  const open = view.status === "open" && !!state;
  const host = view.role === "host";
  const launch = state?.launch ?? null;

  // A reloaded invite link joins again with the saved name; a reloaded host tab reopens its code.
  useEffect(() => {
    if (started.current || view.status !== "idle" || !invited) return;
    started.current = true;
    const saved = readPlayerName();
    if (!saved) return;
    if (rememberedHostCode() === invited) void createParty(saved, invited);
    else void joinParty(invited, saved);
  }, [invited, view.status]);

  // Keep the code in the address so a reload finds the same room.
  useEffect(() => {
    if (!open) return;
    const url = `/phong-chung/?room=${state.code}`;
    if (window.location.pathname + window.location.search !== url) window.history.replaceState(window.history.state, "", url);
  }, [open, state?.code]);

  // Guests follow the game the host opens.
  useEffect(() => {
    if (!open || host || !launch) return;
    const url = takePartyLaunch();
    if (url) router.push(url);
  }, [open, host, launch, router]);

  // The host is back here, so the game room they had open has closed.
  const hostLaunch = host && open && !!launch;
  useEffect(() => {
    if (hostLaunch) endPartyRound();
  }, [hostLaunch]);

  const needName = () => {
    const cleaned = writePlayerName(name);
    if (!cleaned) setFormError("Hãy nhập tên trước.");
    return cleaned;
  };
  const create = () => { const cleaned = needName(); if (cleaned) { setFormError(""); void createParty(cleaned); } };
  const join = () => {
    const cleaned = needName();
    if (!cleaned) return;
    if (code.length !== 4) { setFormError("Mã phòng cần đủ 4 chữ số."); return; }
    setFormError("");
    void joinParty(code, cleaned);
  };
  const leave = () => { leaveParty(); router.push("/"); };
  const copy = async (kind: "code" | "link") => {
    if (!state) return;
    const text = kind === "code" ? state.code : `${window.location.origin}/phong-chung/?room=${state.code}`;
    try { await navigator.clipboard.writeText(text); setCopied(kind); setTimeout(() => setCopied(""), 1600); } catch { /* Clipboard may be blocked. */ }
  };

  const count = state?.members.length ?? 0;
  const choices = partyGameChoices(policy, count, policyStatus(policy));
  const picked = choices.find((choice) => choice.game.id === state?.picked) ?? null;
  const everyoneHere = !!state?.members.every((member) => member.connected);

  return (
    <main className={styles.page}>
      <div className="page-shell">
        <header className="compact-header">
          <Link href="/"><ArrowLeft size={20} /> Trang chủ</Link>
          <span>Phòng chung</span>
        </header>

        {!open && view.status !== "connecting" && (
          <section className={styles.entry} aria-labelledby="party-title">
            <AnimalPet name="Thỏ" size={96} wave className={styles.entryPet} />
            <h1 id="party-title">{invited ? `Vào phòng chung ${invited}` : "Phòng chung"}</h1>
            <p className={styles.lead}>Mời cả nhóm vào một lần. Chủ phòng chọn game, mọi người vào chơi cùng lúc, chơi xong quay lại chọn game khác.</p>
            {(view.error || formError) && (
              <div className={styles.error} role="alert">
                <span>{formError || view.error}</span>
                {view.gameRoom && !formError && (
                  <Link className="button secondary" href={playUrl(view.gameRoom.gameId, "join", "setup", view.gameRoom.code)}>
                    Vào phòng {getGame(view.gameRoom.gameId)?.name}
                  </Link>
                )}
              </div>
            )}
            <form className={styles.form} onSubmit={(event) => { event.preventDefault(); if (invited) join(); else create(); }}>
              <label className={styles.field}>
                <span>Tên của bạn</span>
                <input value={name} maxLength={24} autoComplete="nickname" placeholder="Ví dụ: Minh"
                  onChange={(event) => { setDraftName(event.target.value); writePlayerName(event.target.value); }}
                  onBlur={() => setDraftName((previous) => previous === null ? null : cleanPlayerName(previous))} />
              </label>
              {invited ? (
                <button className="button primary" type="submit"><SignIn size={20} weight="bold" />Vào phòng chung</button>
              ) : (
                <button className="button primary" type="submit"><UsersThree size={20} weight="fill" />Tạo phòng chung</button>
              )}
            </form>
            {!invited && (
              <form className={styles.joinRow} onSubmit={(event) => { event.preventDefault(); join(); }}>
                <label className={styles.codeField}>
                  <span>Đã có mã phòng chung?</span>
                  <input inputMode="numeric" autoComplete="off" maxLength={4} pattern="[0-9]{4}" placeholder="0 0 0 0" aria-label="Mã phòng chung 4 số"
                    value={code} onChange={(event) => setCode(normalizeRoomCode(event.target.value))} />
                </label>
                <button className="button secondary" type="submit" disabled={code.length !== 4}>Vào phòng</button>
              </form>
            )}
          </section>
        )}

        {view.status === "connecting" && (
          <section className="connecting-state"><div className="loading-maze" /><h1>{host ? "Đang mở phòng chung..." : "Đang vào phòng chung..."}</h1><p>Thường chỉ mất vài giây.</p></section>
        )}

        {open && state && (
          <div className={styles.layout}>
            <aside className={styles.roster} aria-label="Người trong phòng">
              <div className={styles.codeBlock}>
                <span className={styles.codeLabel}>Mã phòng chung</span>
                <strong className={styles.code}>{state.code}</strong>
                <div className={styles.copyRow}>
                  <button type="button" className={styles.copy} onClick={() => void copy("code")}>
                    {copied === "code" ? <Check size={16} weight="bold" /> : <Copy size={16} weight="bold" />}{copied === "code" ? "Đã chép" : "Chép mã"}
                  </button>
                  <button type="button" className={styles.copy} onClick={() => void copy("link")}>
                    {copied === "link" ? <Check size={16} weight="bold" /> : <LinkSimple size={16} weight="bold" />}{copied === "link" ? "Đã chép" : "Chép link mời"}
                  </button>
                </div>
              </div>
              <h2 className={styles.rosterTitle}><UsersThree size={20} weight="fill" />{count}/{PARTY_MAX} người</h2>
              <ul className={styles.members}>
                {state.members.map((member, seat) => (
                  <li key={member.id} className={styles.member}>
                    <AnimalAvatar name={member.name} seat={seat} size={38} />
                    <span className={styles.memberName}>{member.name}</span>
                    {member.id === view.memberId && <span className={styles.tag}>Bạn</span>}
                    {member.host && <span className={`${styles.tag} ${styles.hostTag}`}><Crown size={13} weight="fill" />Chủ phòng</span>}
                  </li>
                ))}
              </ul>
              {count < 2 && <p className={styles.hint}>Gửi mã hoặc link cho bạn bè. Trên trang chủ, họ nhập mã vào ô &quot;Vào phòng&quot; là được.</p>}
              <button type="button" className={`button secondary ${styles.leave}`} onClick={leave}>
                <SignOut size={18} weight="bold" />{host ? "Đóng phòng chung" : "Rời phòng chung"}
              </button>
            </aside>

            <section className={styles.games} aria-labelledby="party-games-title">
              <div className={styles.gamesHead}>
                <h1 id="party-games-title">{host ? "Chọn game cho cả nhóm" : launch ? `Cả nhóm đang chơi ${getGame(launch.gameId)?.name}` : picked ? `Chủ phòng đang chọn ${picked.game.name}` : "Chờ chủ phòng chọn game"}</h1>
                {!host && !launch && <p>Khi chủ phòng bắt đầu, bạn sẽ tự vào phòng của game đó.</p>}
              </div>

              {launch && !host && (
                <div className={styles.running} role="status">
                  <GameController size={22} weight="fill" />
                  <span>Bạn đang ở ngoài phòng game. Vào lại để chơi cùng cả nhóm.</span>
                  <button type="button" className="button primary" onClick={() => { const url = followPartyLaunch(); if (url) router.push(url); }}>Vào cùng</button>
                </div>
              )}

              <div className={styles.grid} role={host ? "radiogroup" : "list"} aria-label="Các game">
                {choices.map(({ game, fits, note }) => {
                  const selected = state.picked === game.id;
                  const body = (
                    <>
                      <span className={styles.cover}>
                        <Image src={`/games/${game.id}/cover-640.webp`} alt="" fill sizes="(max-width: 767px) 50vw, 220px" />
                        {selected && <span className={styles.check} aria-hidden="true"><Check size={18} weight="bold" /></span>}
                      </span>
                      <span className={styles.cardCopy}>
                        <strong>{game.name}</strong>
                        <span className={fits ? styles.note : `${styles.note} ${styles.noteOff}`}>{note}</span>
                      </span>
                    </>
                  );
                  return host ? (
                    <button key={game.id} type="button" role="radio" aria-checked={selected} className={styles.card}
                      data-selected={selected || undefined} data-off={!fits || undefined}
                      onClick={() => pickGame(selected ? null : game.id)}>{body}</button>
                  ) : (
                    <div key={game.id} role="listitem" className={styles.card} data-selected={selected || undefined} data-off={!fits || undefined} data-static>{body}</div>
                  );
                })}
              </div>

              {host && (
                <div className={styles.startBar}>
                  <span>{!picked ? "Bấm vào một game để chọn." : !picked.fits ? `${picked.game.name}: ${picked.note.toLowerCase()}.` : !everyoneHere ? "Đợi mọi người kết nối lại." : `${count} người sẽ vào ${picked.game.name} cùng lúc.`}</span>
                  <button type="button" className="button primary" disabled={!picked?.fits || !everyoneHere}
                    onClick={() => { if (!picked) return; const url = startPartyGame(picked.game.id); if (url) router.push(url); }}>
                    <GameController size={20} weight="fill" />{picked ? `Cả nhóm vào ${picked.game.name}` : "Bắt đầu"}
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
