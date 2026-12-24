"use client";
import { useEffect } from "react";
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
export default function Customizer({ value, onChange }: GameOptionsProps<LatDatOptions>) {
  const look = value.look;
  useEffect(() => {
    const stored = loadLook();
    if (stored && JSON.stringify(stored) !== JSON.stringify(look)) onChange({ ...value, look: stored });
    // Only restore once when the lobby opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (patch: Partial<Look>) => {
    const next = { ...look, ...patch };
    saveLook(next);
    onChange({ ...value, look: next });
  };
  return (
    <div className={styles.customizer}>
      <DollPreview look={look} />
      <div className={styles.pickers}>
        {ROWS.map((row) => (
          <fieldset key={row.key} className={styles.swatches}>
            <legend>{row.label}</legend>
            {row.colors.map((color, i) => (
              <button key={color} type="button" aria-label={`${row.label} màu ${i + 1}`} aria-pressed={look[row.key] === i}
                style={{ background: color }} onClick={() => set({ [row.key]: i })} />
            ))}
          </fieldset>
        ))}
        {CHOICES.map((row) => (
          <fieldset key={row.key} className={styles.choices}>
            <legend>{row.label}</legend>
            {row.names.map((name, i) => (
              <button key={name} type="button" aria-pressed={look[row.key] === i} onClick={() => set({ [row.key]: i })}>{name}</button>
            ))}
          </fieldset>
        ))}
      </div>
    </div>
  );
}
