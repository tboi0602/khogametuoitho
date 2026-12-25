"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { RulesSchema } from "@/core/game/rules-schema";
import { normalizeSettings } from "../../logic/settings";
import type { GameMode } from "../../logic/types";
import { ALL_CATEGORY_IDS, WORD_CATEGORIES, type WordCategoryId } from "../../logic/words/categories";
import { entryId } from "../../logic/words/pool";
import type { WordEntry } from "../../logic/words/types";
import { readUsedWords, resetUsedWords } from "../words/used-store";
import { loadWordCatalog } from "../words/word-bank";
import theme from "../theme/theme.module.css";
import { ModeArt } from "./ModeArt";
import styles from "./lobby.module.css";

const MODES: readonly { id: GameMode; name: string; about: string }[] = [
  { id: "classic", name: "Vẽ đoán từ", about: "Một người vẽ, cả phòng đua nhau đoán. Từ 2 người." },
  { id: "relay", name: "Tam sao thất bản", about: "Ra từ, vẽ, đoán, rồi vẽ lại từ vừa đoán. Từ 3 người." },
  { id: "stitch", name: "Vẽ nối tiếp", about: "Mỗi người vẽ một phần, chỉ thấy mép tranh của người trước. Từ 2 người." },
];
const ROUND_PRESETS = [2, 3, 5];
const PART_PRESETS = [3, 4, 6];
const DRAW_PRESETS = [60, 80, 120];

type Props = {
  schema: RulesSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  online: boolean;
  occupied?: number;
};

function NumberChoice({ label, presets, value, min, max, step = 1, onChange }: {
  label: string; presets: readonly number[]; value: number; min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  // Half-typed numbers ("1" on the way to "120") stay in the box until they are valid.
  const [draft, setDraft] = useState<string | null>(null);
  const [custom, setCustom] = useState(false);
  // The box only shows for a number the chips do not offer, so the same value is never written twice.
  const typing = custom || !presets.includes(value);
  return (
    <div className={styles.choice}>
      <span>{label}</span>
      <div className={styles.segments} role="group" aria-label={label}>
        {presets.map((n) => <button key={n} type="button" aria-pressed={!typing && value === n} onClick={() => { setCustom(false); onChange(n); }}>{n}</button>)}
        <button type="button" aria-pressed={typing} onClick={() => setCustom(true)}>Khác</button>
        {typing && <input type="number" aria-label={`${label}, từ ${min} đến ${max}`} min={min} max={max} step={step} value={draft ?? value}
          onChange={(e) => {
            setDraft(e.target.value);
            const next = Number(e.target.value);
            if (e.target.value && next >= min && next <= max) onChange(next);
          }}
          onBlur={() => setDraft(null)} />}
      </div>
    </div>
  );
}

/** Mode, lengths and word bank. The host edits; everyone else sees the same choices. */
export function WordSettings({ value, onChange, readOnly = false }: Props) {
  const id = useId();
  const rules = normalizeSettings(value);
  const [catalog, setCatalog] = useState<readonly WordEntry[]>([]);
  const [usedIds, setUsedIds] = useState<Set<string>>(() => new Set(Object.keys(readUsedWords().ids)));
  const [pickOne, setPickOne] = useState(false);
  const [customDraft, setCustomDraft] = useState(() => rules.customWords.join(", "));

  useEffect(() => {
    let cancelled = false;
    void loadWordCatalog().then((res) => {
      if (cancelled) return;
      setCatalog(res.catalog);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (patch: Partial<typeof rules>) => {
    onChange(normalizeSettings({ ...rules, ...patch }));
  };

  const stats = useMemo(() => {
    const maxLevel = rules.level === "easy" ? 1 : 2;
    const perCat: Record<string, { total: number; left: number }> = {};
    for (const c of WORD_CATEGORIES) perCat[c.id] = { total: 0, left: 0 };
    let selectedTotal = 0;
    let selectedLeft = 0;
    const selectedSet = new Set<string>(rules.categories);

    let usedCount = 0;
    for (const entry of catalog) {
      const isLeft = !usedIds.has(entryId(entry));
      if (!isLeft) usedCount++;
      if (entry.l > maxLevel) continue;
      const bucket = perCat[entry.c];
      if (!bucket) continue;
      bucket.total++;
      if (isLeft) bucket.left++;
      if (selectedSet.has(entry.c)) {
        selectedTotal++;
        if (isLeft) selectedLeft++;
      }
    }
    return { perCat, selectedTotal, selectedLeft, usedCount };
  }, [catalog, rules.categories, rules.level, usedIds]);

  const toggleCategory = (catId: WordCategoryId) => {
    if (readOnly) return;
    if (pickOne) {
      setPickOne(false);
      update({ categories: [catId] });
      return;
    }
    const exists = rules.categories.includes(catId);
    const next = exists
      ? rules.categories.filter((c) => c !== catId)
      : [...rules.categories, catId];
    if (next.length === 0) return; // keep at least 1 category
    update({ categories: next });
  };

  const handleResetUsed = () => {
    const cleared = resetUsedWords();
    setUsedIds(new Set(Object.keys(cleared.ids)));
  };

  const applyCustomWords = () => {
    const parsed = customDraft
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .slice(0, 100);
    update({ customWords: parsed });
  };

  return (
    <fieldset className={styles.rules} disabled={readOnly}>
      <legend>{readOnly ? "Chủ phòng chọn cách chơi" : "Chọn cách chơi"}</legend>
      <div className={styles.modes} role="group" aria-label="Chế độ chơi">
        {MODES.map((mode) => (
          <button key={mode.id} type="button" aria-label={mode.name} aria-pressed={rules.mode === mode.id} onClick={() => update({ mode: mode.id })}>
            <ModeArt mode={mode.id} />
            <strong>{mode.name}</strong>
            <span>{mode.about}</span>
          </button>
        ))}
      </div>

      <div className={styles.numbers}>
        {rules.mode === "classic" && (
          <NumberChoice label="Số vòng" presets={ROUND_PRESETS} value={rules.rounds} min={1} max={10} onChange={(rounds) => update({ rounds })} />
        )}
        {rules.mode === "stitch" && (
          <NumberChoice label="Số phần mỗi tranh (tối đa bằng số người)" presets={PART_PRESETS} value={rules.parts} min={2} max={8} onChange={(parts) => update({ parts })} />
        )}
        <NumberChoice label="Giây cho mỗi lượt vẽ" presets={DRAW_PRESETS} value={rules.drawSeconds} min={30} max={180} step={10} onChange={(drawSeconds) => update({ drawSeconds })} />
      </div>

      <details className={styles.words}>
        <summary>
          {rules.mode === "classic" ? "Kho từ" : "Kho từ gợi ý"}
          <span>{stats.selectedLeft}/{stats.selectedTotal} từ chưa chơi</span>
        </summary>
        <div className={styles.wordsBody}>
          <div className={styles.choice}>
            <span>Độ khó</span>
            <div className={styles.segments} role="group" aria-label="Độ khó">
              {([["easy", "Chỉ từ dễ"], ["mixed", "Dễ và vừa"]] as const).map(([level, label]) => (
                <button key={level} type="button" aria-pressed={rules.level === level} onClick={() => update({ level })}>{label}</button>
              ))}
            </div>
          </div>
          {!readOnly && (
            <div className={styles.choice}>
              <span>{pickOne ? "Chọn một chủ đề bên dưới" : `Đã chọn ${rules.categories.length}/${ALL_CATEGORY_IDS.length} chủ đề`}</span>
              <div className={styles.segments}>
                <button type="button" onClick={() => {
                  setPickOne(false);
                  update({ categories: [...ALL_CATEGORY_IDS] });
                }}>Chọn tất cả</button>
                <button type="button" aria-pressed={pickOne} onClick={() => setPickOne(!pickOne)}>
                  {pickOne ? "Hủy" : "Chọn một chủ đề"}
                </button>
              </div>
            </div>
          )}
          <div className={styles.categories} role="group" aria-label="Chủ đề">
            {WORD_CATEGORIES.map((cat) => {
              const info = stats.perCat[cat.id];
              return (
                <button key={cat.id} type="button" aria-pressed={!pickOne && rules.categories.includes(cat.id)}
                  className={info.total > 0 && info.left === 0 ? styles.depleted : undefined} onClick={() => toggleCategory(cat.id)}>
                  {cat.label}{info.total > 0 && <small>{info.left}/{info.total}</small>}
                </button>
              );
            })}
          </div>
          {!readOnly && (
            <label className={styles.custom} htmlFor={`${id}-custom`}>
              Từ của riêng bạn, cách nhau bằng dấu phẩy
              <textarea id={`${id}-custom`} rows={2} value={customDraft} placeholder="trà sữa trân châu, cầu Rồng, mèo mướp"
                onChange={(e) => setCustomDraft(e.target.value)} onBlur={applyCustomWords} />
            </label>
          )}
          {!readOnly && rules.customWords.length > 0 && (
            <div className={styles.segments} role="group" aria-label="Cách dùng từ của bạn">
              <button type="button" aria-pressed={rules.customMode === "mix"} onClick={() => update({ customMode: "mix" })}>
                Trộn {rules.customWords.length} từ vào kho
              </button>
              <button type="button" aria-pressed={rules.customMode === "only"} onClick={() => update({ customMode: "only" })}>
                Chỉ dùng từ của bạn
              </button>
            </div>
          )}
          {!readOnly && stats.usedCount > 0 && (
            <button type="button" className={`${theme.button} ${styles.reset}`} onClick={handleResetUsed}>
              Cho {stats.usedCount} từ đã chơi quay lại kho
            </button>
          )}
        </div>
      </details>
    </fieldset>
  );
}
