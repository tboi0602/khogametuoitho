"use client";
import { useEffect, useState, type MouseEvent } from "react";
import { CaretLeft, CaretRight, Microphone, MicrophoneSlash, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import type { VoicePeerView, VoiceView } from "@/core/voice/voice-room";
import { FullscreenPortal } from "./FullscreenPortal";
import s from "./VoicePanel.module.css";

const TOGGLE_KEY = "Backquote";

function describe(peer: VoicePeerView | undefined) {
  if (peer?.status === "failed") return "Chưa nối được tiếng";
  if (!peer?.mic) return "Tắt mic";
  if (peer.status !== "connected") return "Đang nối tiếng…";
  return peer.speaking ? "Đang nói" : "Mở mic";
}

export function VoicePanel({ view, playerId, members, onToggleMicrophone, onToggleMuted }: {
  view: VoiceView; playerId: string; members: readonly { id: string; name: string }[]; onToggleMicrophone: () => void; onToggleMuted: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== TOGGLE_KEY || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return;
      event.preventDefault();
      onToggleMicrophone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onToggleMicrophone]);
  // Buttons must not take focus, or the game would lose its keys and Space would press them.
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  const others = members.filter(({ id }) => id !== playerId);
  const talking = others.filter(({ id }) => view.peers[id]?.speaking && !view.peers[id].muted);
  const label = view.mic ? "Tắt micro" : "Bật micro";
  return <FullscreenPortal><aside className={s.voice} aria-label="Trò chuyện bằng giọng nói" onMouseDown={keepFocus}>
    <div className={s.bar}>
      <button type="button" className={s.mic} data-on={view.mic} data-speaking={view.speaking} disabled={view.busy} aria-pressed={view.mic} aria-label={label} title={`${label} (phím \`)`} onClick={onToggleMicrophone}>
        {view.mic ? <Microphone size={18} weight="fill" /> : <MicrophoneSlash size={18} />}
      </button>
      <button type="button" aria-expanded={open} aria-label="Danh sách giọng nói" title="Danh sách giọng nói" onClick={() => setOpen(!open)}>{open ? <CaretLeft size={13} /> : <CaretRight size={13} />}</button>
    </div>
    <div className={s.side}>
    {!open && talking.length > 0 && <div className={s.talking}>{talking.map(({ id, name }) => <span key={id}><SpeakerHigh size={13} weight="fill" /> {name}</span>)}</div>}
    {view.error && <p className={s.error} role="alert">{view.error}</p>}
    {open && <ul className={s.list}>
      {others.map(({ id, name }) => {
        const peer = view.peers[id];
        const mute = peer?.muted ? `Nghe lại ${name}` : `Tắt tiếng ${name}`;
        return <li key={id} data-speaking={!!peer?.speaking}>
          <span><strong>{name}</strong><small>{describe(peer)}</small></span>
          <button type="button" aria-label={mute} title={mute} aria-pressed={!!peer?.muted} onClick={() => onToggleMuted(id)}>{peer?.muted ? <SpeakerSlash size={17} weight="fill" /> : <SpeakerHigh size={17} />}</button>
        </li>;
      })}
      {!others.length && <li><small>Chưa có ai khác trong phòng.</small></li>}
      <li><small>Bấm phím ` (dưới Esc) để bật hoặc tắt mic. Nên đeo tai nghe để không bị vọng.</small></li>
    </ul>}
    </div>
  </aside></FullscreenPortal>;
}
