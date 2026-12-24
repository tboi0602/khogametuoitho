"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { RulesSchema } from "@/core/game/rules-schema";
import { normalizeSettings } from "../../logic/settings";
import { RELAY_MIN_PLAYERS } from "../../logic/relay/rotation";
import { WORD_CATEGORIES, type WordCategoryId } from "../../logic/words/categories";
import { entryId } from "../../logic/words/pool";
import type { WordEntry } from "../../logic/words/types";
import { readUsedWords, resetUsedWords } from "../words/used-store";
import { loadWordCatalog } from "../words/word-bank";
import { GalleryButton } from "../gallery/GalleryButton";
import styles from "../layout.module.css";

const ROUND_PRESETS = [2, 3, 5];

type Props = {
  schema: RulesSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  online: boolean;
  occupied?: number;
};

export function WordBankPanel({ value, onChange, readOnly = false }: Props) {
  const id = useId();
  const rules = normalizeSettings(value);
  const relay = rules.mode === "relay";
  const [catalog, setCatalog] = useState<readonly WordEntry[]>([]);
  const [packCount, setPackCount] = useState(0);
  const [usedIds, setUsedIds] = useState<Set<string>>(() => new Set(Object.keys(readUsedWords().ids)));
  const [customDraft, setCustomDraft] = useState(() => rules.customWords.join(", "));

  useEffect(() => {
    let cancelled = false;
    void loadWordCatalog().then((res) => {
      if (cancelled) return;
      setCatalog(res.catalog);
      setPackCount(res.packCount);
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

    for (const entry of catalog) {
      if (entry.l > maxLevel) continue;
      const bucket = perCat[entry.c];
      if (!bucket) continue;
      bucket.total++;
      const isLeft = !usedIds.has(entryId(entry));
      if (isLeft) bucket.left++;
      if (selectedSet.has(entry.c)) {
        selectedTotal++;
        if (isLeft) selectedLeft++;
      }
    }
    return { perCat, selectedTotal, selectedLeft, usedCount: usedIds.size };
  }, [catalog, rules.categories, rules.level, usedIds]);

  const toggleCategory = (catId: WordCategoryId) => {
    if (readOnly) return;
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
    <details className="rules-disclosure" open>
      <summary>
        Luật &amp; Kho từ{" "}
        <span>
          {readOnly
            ? "Xem cấu hình"
            : `${stats.selectedLeft}/${stats.selectedTotal} từ sẵn sàng`}
        </span>
      </summary>
      <fieldset className="room-rules" disabled={readOnly}>
        <legend>Cấu hình Vẽ Đoán Từ{readOnly ? " · Chủ phòng đã chọn" : ""}</legend>

        <div className="field rule-choice">
          <span>Chế độ</span>
          <div className="rule-segments" role="group" aria-label="Chế độ chơi">
            {(
              [
                ["classic", "Vẽ đoán từ"],
                ["relay", "Tam sao thất bản"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={rules.mode === val}
                onClick={() => update({ mode: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {relay && (
          <p className={styles.modeNote}>
            Cần từ {RELAY_MIN_PLAYERS} người. Ai cũng ra một từ, rồi chuyền tay nhau: người vẽ, người
            đoán, người vẽ lại… Không ai nhận lại từ của mình. Hết một vòng chuyền sẽ chiếu lại
            từng chuỗi. Kho từ bên dưới dùng để gợi ý.
          </p>
        )}

        {!relay && (
          <div className="field rule-choice">
            <span>Số vòng</span>
            <div className="rule-segments" role="group" aria-label="Chọn nhanh số vòng">
              {ROUND_PRESETS.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={rules.rounds === count}
                  onClick={() => update({ rounds: count })}
                >
                  {count} vòng
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.rulesGrid}>
          {!relay && <div className="field">
            <label htmlFor={`${id}-rounds`}>Số vòng khác (1–10)</label>
            <input
              id={`${id}-rounds`}
              type="number"
              min={1}
              max={10}
              step={1}
              value={rules.rounds}
              onChange={(e) => update({ rounds: Number(e.target.value) })}
            />
          </div>}
          <div className="field">
            <label htmlFor={`${id}-draw`}>Thời gian vẽ (s)</label>
            <input
              id={`${id}-draw`}
              type="number"
              min={30}
              max={180}
              step={10}
              value={rules.drawSeconds}
              onChange={(e) => update({ drawSeconds: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="field rule-choice">
          <span>Độ khó từ</span>
          <div className="rule-segments" role="group">
            {(
              [
                ["easy", "Chỉ từ dễ"],
                ["mixed", "Dễ + vừa"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={rules.level === val}
                onClick={() => update({ level: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.wordBankSummary}>
          <span>
            Kho từ ({packCount} gói): <strong>{stats.selectedLeft}</strong> / {stats.selectedTotal}{" "}
            còn lại · Đã chơi {stats.usedCount}
          </span>
          {!readOnly && stats.usedCount > 0 && (
            <button
              type="button"
              className={styles.resetWordsBtn}
              onClick={handleResetUsed}
            >
              Làm mới từ đã chơi
            </button>
          )}
        </div>

        <div className={styles.categoryChips} role="group" aria-label="Chọn danh mục từ">
          {WORD_CATEGORIES.map((cat) => {
            const selected = rules.categories.includes(cat.id);
            const info = stats.perCat[cat.id];
            const depleted = info && info.total > 0 && info.left === 0;
            return (
              <button
                key={cat.id}
                type="button"
                className={[
                  styles.catChip,
                  selected ? styles.catChipActive : "",
                  depleted ? styles.catChipDepleted : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-pressed={selected}
                onClick={() => toggleCategory(cat.id)}
              >
                <span>{cat.label}</span>
                {info && info.total > 0 && (
                  <small>
                    {info.left}/{info.total}
                  </small>
                )}
              </button>
            );
          })}
        </div>

        {!readOnly && (
          <div className={styles.customWordsBox}>
            <label htmlFor={`${id}-custom`}>
              Từ tuỳ chỉnh (cách nhau bằng dấu phẩy hoặc xuống dòng, tối đa 100 từ)
            </label>
            <textarea
              id={`${id}-custom`}
              rows={2}
              value={customDraft}
              placeholder="Ví dụ: trà sữa trân châu, cây cầu rồng, con mèo mướp..."
              onChange={(e) => setCustomDraft(e.target.value)}
              onBlur={applyCustomWords}
            />
            {rules.customWords.length > 0 && (
              <div className="rule-segments" role="group">
                <button
                  type="button"
                  aria-pressed={rules.customMode === "mix"}
                  onClick={() => update({ customMode: "mix" })}
                >
                  Trộn cùng kho ({rules.customWords.length})
                </button>
                <button
                  type="button"
                  aria-pressed={rules.customMode === "only"}
                  onClick={() => update({ customMode: "only" })}
                >
                  Chỉ dùng từ tuỳ chỉnh
                </button>
              </div>
            )}
          </div>
        )}
      </fieldset>
      <div className={styles.galleryRow}><GalleryButton /></div>
    </details>
  );
}
