"use client";
import { useEffect, useState } from "react";
import { ArrowsClockwise, Check, DiceFive, GenderFemale, GenderMale, Smiley, Star, TShirt } from "@phosphor-icons/react";
import { outfits, presetGroups } from "./wardrobe";
import { BODIES, defaultLook, NO_PANTS, NO_SHIRT, parseLook } from "../../logic/look";
import type { GameOptionsProps } from "@/core/game/client";
import { CUTS, FACES, GLASSES, HAIR, HAIR_STYLES, HATS, lookColors, NOSES, OUTFITS, PANTS, SHIRT, SKIN, type Look } from "../../logic/look";
import { loadLook, saveLook, type LatDatOptions } from "../options";
import { playUi } from "../audio/engine";
import DollPreview from "./DollPreview";
import { ChoiceIcon, type ChoiceKey } from "./icons/ChoiceIcon";
import styles from "./customizer.module.css";

const ROWS: { key: "skin" | "hair" | "shirt" | "pants"; label: string; colors: readonly string[] }[] = [
  { key: "skin", label: "Da", colors: SKIN },
  { key: "hair", label: "Tóc", colors: HAIR },
  { key: "shirt", label: "Áo", colors: SHIRT },
  { key: "pants", label: "Quần", colors: PANTS },
];

const CHOICES: { key: ChoiceKey; label: string; names: readonly string[]; clear?: number }[] = [
  { key: "style", label: "Kiểu tóc", names: HAIR_STYLES },
  { key: "face", label: "Khuôn mặt", names: FACES },
  { key: "nose", label: "Mũi", names: NOSES },
  { key: "hat", label: "Mũ", names: HATS },
  { key: "glasses", label: "Kính", names: GLASSES },
  { key: "outfit", label: "Kiểu áo", names: OUTFITS, clear: NO_SHIRT },
  { key: "cut", label: "Kiểu quần", names: CUTS, clear: NO_PANTS },
];

const TABS = [
  { label: "Phối sẵn", Icon: Star },
  { label: "Diện mạo", Icon: Smiley },
  { label: "Trang phục", Icon: TShirt },
] as const;

/** Lobby options: presets grouped by series/theme, appearance and outfits; remembered per device. */
export default function Customizer({ value, onChange, lobby }: GameOptionsProps<LatDatOptions>) {
  const look = value.look;
  const players =
    lobby?.room.members
      .filter((m) => m.connected)
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({
        id: m.id,
        seat: m.seat,
        name: m.name,
        self: m.id === lobby.playerId,
        look: m.id === lobby.playerId ? look : (parseLook(m.appearance) ?? defaultLook()),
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
    next.body = Math.floor(Math.random() * BODIES.length);
    for (const row of ROWS) next[row.key] = Math.floor(Math.random() * row.colors.length);
    for (const row of CHOICES) next[row.key] = Math.floor(Math.random() * row.names.length);
    playUi("shuffle");
    set(next);
  }
  const palette = lookColors(look);
  return (
    <div className={styles.customizer} data-count={players.length}>
      <div className={styles.stage}>
        <DollPreview players={players} portraits={portraits} />
        {players.length > 1 ? (
          <div className={styles.labels}>
            {players.map((p) => (
              <b key={p.id} data-self={p.self} title={p.name}>
                {p.self ? "Bạn" : p.name}
              </b>
            ))}
          </div>
        ) : (
          <span>
            <ArrowsClockwise weight="bold" /> Kéo để xoay
          </span>
        )}
      </div>
      <section className={styles.panel}>
        <div className={styles.heading}>
          <h1>Phòng thay đồ</h1>
          <div className={styles.headingTools}>
            <div className={styles.genderToggle} role="group" aria-label="Dáng nhân vật">
              {BODIES.map((label, i) => {
                const Icon = i === 1 ? GenderFemale : GenderMale;
                return (
                  <button
                    key={label}
                    type="button"
                    data-gender={i === 1 ? "female" : "male"}
                    aria-pressed={look.body === i}
                    onClick={() => {
                      playUi("pop");
                      set({ body: i });
                    }}
                  >
                    <Icon size={17} weight="bold" />
                    {label}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={shuffle}>
              <DiceFive size={20} weight="fill" />
              Ngẫu nhiên
            </button>
          </div>
        </div>
        <div className={styles.tabs}>
          {TABS.map(({ Icon, label }, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={tab === i}
              onClick={() => {
                playUi("click");
                select(i);
              }}
            >
              <Icon size={19} weight="fill" />
              {label}
            </button>
          ))}
        </div>
        {tab === 0 ? (
          <div className={styles.presetSections}>
            {presetGroups.map(({ title, items }) => (
              <section key={title} className={styles.presetGroup}>
                <h2 className={styles.presetHeading}>{title}</h2>
                <div className={styles.cards}>
                  {items.map((item) => {
                    const i = outfits.indexOf(item);
                    const active = Object.entries(item.look).every(([k, v]) => look[k as keyof Look] === v);
                    return (
                      <button
                        key={item.name}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          playUi("pop");
                          set(item.look);
                        }}
                        style={{ backgroundColor: item.background }}
                      >
                        <span style={{ backgroundImage: images[i] ? "url(" + images[i] + ")" : undefined }} />
                        {active && <Check weight="bold" />}
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className={styles.pickers}>
            {ROWS.filter((_, i) => (tab === 1 ? i < 2 : i >= 2)).map((row) => (
              <div key={row.key} className={styles.swatchGroup} role="group" aria-label={row.label}>
                <span className={styles.groupLabel}>{row.label}</span>
                <div className={styles.swatchRow}>
                  {row.colors.map((color, i) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`${row.label} màu ${i + 1}`}
                      aria-pressed={look[row.key] === i}
                      style={{ background: color }}
                      onClick={() => {
                        playUi("pop");
                        set({ [row.key]: i });
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
            {CHOICES.filter((_, i) => (tab === 1 ? i < 3 : i >= 3)).map((row) => (
              <div key={row.key} className={styles.choiceGroup} role="group" aria-label={row.label}>
                <span className={styles.groupLabel}>{row.label}</span>
                <div className={styles.choiceGrid}>
                  {row.clear !== undefined && (
                    <button
                      type="button"
                      className={styles.noClothing}
                      title={row.names[row.clear]}
                      aria-label={row.names[row.clear]}
                      aria-pressed={look[row.key] === row.clear}
                      onClick={() => set({ [row.key]: row.clear })}
                    >
                      Không mặc
                    </button>
                  )}
                  {row.names.map((name, i) => i === row.clear ? null : (
                    <button
                      key={name}
                      type="button"
                      title={name}
                      aria-label={name}
                      aria-pressed={look[row.key] === i}
                      onClick={() => {
                        playUi("pop");
                        set({ [row.key]: i });
                      }}
                    >
                      <ChoiceIcon category={row.key} index={i} colors={palette} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
