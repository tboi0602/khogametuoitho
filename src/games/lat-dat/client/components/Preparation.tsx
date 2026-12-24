"use client";
import { useState } from "react";
import { ArrowLeft, CheckCircle, Copy, Play, Users } from "@phosphor-icons/react";
import type { PreparationProps } from "@/core/game/client";
import s from "./customizer.module.css";

export default function Preparation({ options, rules, room, playerId, inviteUrl, canStart, onReady, onStart, onExit, localName, onName }: PreparationProps) {
  const [copy, setCopy] = useState("Mời bạn");
  const me = room?.members.find(m => m.id === playerId);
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
        <button onClick={onExit}><ArrowLeft weight="bold" />{room ? "Rời phòng" : "Quay lại"}</button>
        <strong>Lật Đật</strong>
        {room ? <button onClick={invite}><Copy weight="bold" />{room.code} · {copy}</button> :
          <input aria-label="Tên của bạn" placeholder="Tên của bạn" value={localName} maxLength={24} onChange={e => onName(e.target.value)} />}
      </header>
      {options}
      <section className={s.bar}>
        {rules}
        {room && <div className={s.players}>
          <b><Users weight="fill" /> {room.members.length}/{room.maxPlayers}</b>
          {room.members.map(m => <span key={m.id} title={m.name} data-ready={m.ready}>
            <CheckCircle weight="fill" />{m.name}{m.host ? " ★" : ""}{!m.connected && " (mất kết nối)"}
          </span>)}
        </div>}
        <div className={s.actions}>
          {room && <button onClick={onReady}>{me?.ready ? "Hủy sẵn sàng" : "Tôi đã sẵn sàng"}</button>}
          {(!room || me?.host) && <button className={s.start} disabled={!canStart} onClick={onStart}><Play weight="fill" />{room ? "Bắt đầu trận" : "Vào chơi"}</button>}
          {room && !canStart && <small>{room.members.length < room.minPlayers ? "Chờ thêm người chơi" : "Chờ cả nhóm sẵn sàng"}</small>}
          {room && canStart && !me?.host && <small>Chờ chủ phòng bắt đầu</small>}
        </div>
      </section>
    </div>
  </main>;
}
