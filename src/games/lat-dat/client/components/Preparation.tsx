"use client";
import { useState } from "react";
import { ArrowLeft, CheckCircle, Copy, Play, Users } from "@phosphor-icons/react";
import type { PreparationProps } from "@/core/game/client";
import s from "./customizer.module.css";

export default function Preparation({ options, rules, room, playerId, inviteUrl, canStart, onStart, onExit }: PreparationProps) {
  const [copy, setCopy] = useState("Mời bạn");
  if (!room) return null;
  const me = room.members.find(m => m.id === playerId);
  async function invite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopy("Đã chép");
    } catch { setCopy("Dùng mã phòng"); }
    window.setTimeout(() => setCopy("Mời bạn"), 1800);
  }
  return <main className={s.sky}>
    <div className={s.layout}>
      <header className={s.top}>
        <button onClick={onExit}><ArrowLeft weight="bold" />Rời phòng</button>
        <strong>Lật Đật · SOLO</strong>
        <button onClick={invite}><Copy weight="bold" />{room.code} · {copy}</button>
      </header>
      {options}
      <section className={s.bar}>
        {rules}
        <div className={s.players}>
          <b><Users weight="fill" /> {room.members.length}/{room.maxPlayers}</b>
          {room.members.map(m => <span key={m.id} title={m.name} data-connected={m.connected}>
            <CheckCircle weight="fill" />{m.name}{m.host ? " ★" : ""}{!m.connected && " (mất kết nối)"}
          </span>)}
        </div>
        <div className={s.actions}>
          {me?.host && <button className={s.start} disabled={!canStart} onClick={onStart}><Play weight="fill" />Bắt đầu trận</button>}
          {!canStart && <small>{room.members.length < room.minPlayers ? "Chờ thêm người chơi" : "Số người này chưa được mở"}</small>}
          {canStart && !me?.host && <small>Chờ chủ phòng bắt đầu</small>}
        </div>
      </section>
    </div>
  </main>;
}
