"use client";
import { useEffect, useState } from "react";
import { ArrowsClockwise, Check, DiceFive, Smiley, TShirt, Sparkle } from "@phosphor-icons/react";
import { outfits } from "./wardrobe";
import { defaultLook, parseLook } from "../../logic/look";
import type { GameOptionsProps } from "@/core/game/client";
import { FACES, HAIR, HAIR_STYLES, HATS, NOSES, OUTFITS, PANTS, SHIRT, SKIN, type Look } from "../../logic/look";
import { loadLook, saveLook, type LatDatOptions } from "../options";
import DollPreview from "./DollPreview";
import styles from "./customizer.module.css";

const ROWS: { key: "skin" | "hair" | "shirt" | "pants"; label: string; colors: readonly string[] }[] = [
  { key: "skin", label: "Da", colors: SKIN },
  { key: "hair", label: "Tóc", colors: HAIR },
  { key: "shirt", label: "Áo", colors: SHIRT },
  { key: "pants", label: "Quần", colors: PANTS },
];

const CHOICES: { key: "style" | "face" | "nose" | "hat" | "outfit"; label: string; names: readonly string[] }[] = [
  { key: "style", label: "Kiểu tóc", names: HAIR_STYLES },
  { key: "face", label: "Khuôn mặt", names: FACES },
  { key: "nose", label: "Mũi", names: NOSES },
  { key: "hat", label: "Mũ", names: HATS },
  { key: "outfit", label: "Trang phục", names: OUTFITS },
];

/** Lobby options: colours, hairstyle, face, nose, hat and outfit; remembered per device. */
export default function Customizer({ value, onChange, lobby }: GameOptionsProps<LatDatOptions>) {
  const look = value.look;
  const players = lobby?.room.members.filter(m => m.connected).sort((a,b) => a.seat - b.seat).map(m => ({
    id: m.id, seat: m.seat, name: m.name, self: m.id === lobby.playerId,
    look: m.id === lobby.playerId ? look : parseLook(m.appearance) ?? defaultLook(),
  })) ?? [];
  if (!players.length) players.push({ id: "solo", seat: 0, name: "Bạn", self: true, look });
  const [tab, select] = useState(0);
  const [images, portraits] = useState<string[]>([]);
  useEffect(() => {
    const stored = loadLook();
    lobby?.onAppearance(stored ?? look);
    if (stored && JSON.stringify(stored) !== JSON.stringify(look)) onChange({ ...value, look: stored });
    // Only restore once when the lobby opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (patch: Partial<Look>) => {
    const next = { ...look, ...patch };
    saveLook(next);
    lobby?.onAppearance(next);
    onChange({ ...value, look: next });
  };
  function shuffle() {
    const next = { ...look };
    for (const row of ROWS) next[row.key] = Math.floor(Math.random() * row.colors.length);
    for (const row of CHOICES) next[row.key] = Math.floor(Math.random() * row.names.length);
    set(next);
  }
  return (
    <div className={styles.customizer} data-count={players.length}>
      <div className={styles.stage}>
        <DollPreview players={players} portraits={portraits} />
        {players.length > 1 ? <div className={styles.labels}>
          {players.map(p => <b key={p.id} data-self={p.self} title={p.name}>{p.self ? "Bạn" : p.name}</b>)}
        </div> : <span><ArrowsClockwise weight="bold" /> Kéo để xoay</span>}
      </div>
      <section className={styles.panel}>
        <div className={styles.heading}>
          <h1>Phòng thay đồ</h1>
          <button onClick={shuffle}><DiceFive size={20} weight="fill" />Ngẫu nhiên</button>
        </div>
        <div className={styles.tabs}>
          {[Sparkle, Smiley, TShirt].map((Icon,i) => <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            <Icon size={19} weight="fill" />{["Phối sẵn","Diện mạo","Trang phục"][i]}
          </button>)}
        </div>
        {tab === 0 ? <div className={styles.cards}>
          {outfits.map((item,i) => {
            const active = Object.entries(item.look).every(([k,v]) => look[k as keyof Look] === v);
            return <button key={item.name} aria-pressed={active} onClick={() => set(item.look)} style={{ backgroundColor: item.background }}>
              <span style={{ backgroundImage: images[i] ? "url(" + images[i] + ")" : undefined }} />
              {active && <Check weight="bold" />}{item.name}
            </button>;
          })}
        </div> : <div className={styles.pickers}>
        {ROWS.filter((_,i) => tab === 1 ? i < 2 : i >= 2).map((row) => (
          <fieldset key={row.key} className={styles.swatches}>
            <legend>{row.label}</legend>
            {row.colors.map((color, i) => (
              <button key={color} type="button" aria-label={`${row.label} màu ${i + 1}`} aria-pressed={look[row.key] === i}
                style={{ background: color }} onClick={() => set({ [row.key]: i })} />
            ))}
          </fieldset>
        ))}
        {CHOICES.filter((_,i) => tab === 1 ? i < 3 : i >= 3).map((row) => (
          <fieldset key={row.key} className={styles.choices}>
            <legend>{row.label}</legend>
            {row.names.map((name, i) => (
              <button key={name} type="button" aria-pressed={look[row.key] === i} onClick={() => set({ [row.key]: i })}>{name}</button>
            ))}
          </fieldset>
        ))}
        </div>}
      </section>
    </div>
  );
}
