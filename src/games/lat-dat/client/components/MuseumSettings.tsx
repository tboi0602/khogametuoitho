"use client";
import { useRef, useState, type ReactNode } from "react";
import { Palette, ShieldCheck, Timer, Trophy, Users } from "@phosphor-icons/react";
import {
  DURATION_RANGE,
  NPC_RANGE,
  PAINTING_RANGE,
  POLICE_RANGE,
  SIMILARITY_RANGE,
  durationOptions,
  museumSizeOptions,
  npcOptions,
  paintingOptions,
  policeOptions,
  similarityOptions,
  type SoloConfig,
} from "../../logic/mode";
import { HEIST_TIME, MUSEUM_SIZE_META } from "../../logic/solo/maps/museum";
import { playUi } from "../audio/engine";
import { ARENA_VISUALS } from "./arena-visuals";
import s from "./arena-picker.module.css";

export function formatHeistDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins === 0) return `${rem} giây`;
  if (rem === 0) return `${mins} phút`;
  return `${mins} phút ${rem} giây`;
}

function durationPresetLabel(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins} phút` : `${mins}p${rem}`;
}

type NumberSettingProps = {
  label: string;
  icon: ReactNode;
  value: number;
  presets: readonly { value: number; label: string }[];
  range: readonly [number, number];
  step?: number;
  unit: string;
  readOnly: boolean;
  preview?: (n: number) => string;
  onSelect: (n: number) => void;
};

function NumberRuleRow({
  label,
  icon,
  value,
  presets,
  range: [min, max],
  step = 1,
  unit,
  readOnly,
  preview,
  onSelect,
}: NumberSettingProps) {
  const isPreset = presets.some((p) => p.value === value);
  const [customOpen, setCustomOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  const showCustom = customOpen || !isPreset;

  function openCustom() {
    if (readOnly) return;
    playUi("pop");
    setCustomOpen(true);
    setDraft(String(value));
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }

  function handleChange(raw: string) {
    setDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() !== "" && Number.isInteger(parsed) && parsed >= min && parsed <= max && parsed !== value) {
      onSelect(parsed);
    }
  }

  function commitBlur() {
    setFocused(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onSelect(clamped);
  }

  const shownValue = focused ? draft : String(value);
  const parsedShown = Number(shownValue);
  const previewText =
    preview && Number.isFinite(parsedShown) && parsedShown >= min && parsedShown <= max
      ? preview(Math.round(parsedShown))
      : null;

  return (
    <div className={s.ruleBlock} role="group" aria-label={label}>
      <span className={s.ruleTitle}>
        {icon} {label}
      </span>
      <div className={s.hpPills}>
        {presets.map((preset) => (
          <button
            key={preset.value}
            type="button"
            disabled={readOnly}
            aria-pressed={!showCustom && preset.value === value}
            onClick={() => {
              setCustomOpen(false);
              playUi("pop");
              onSelect(preset.value);
            }}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          disabled={readOnly}
          aria-pressed={showCustom}
          onClick={openCustom}
        >
          Khác
        </button>
        {showCustom && (
          <label className={s.customInputWrap}>
            <input
              ref={inputRef}
              type="number"
              inputMode="numeric"
              className={s.customInput}
              aria-label={`${label} tùy chỉnh (${min}–${max} ${unit})`}
              min={min}
              max={max}
              step={step}
              disabled={readOnly}
              value={shownValue}
              onFocus={() => {
                setDraft(String(value));
                setFocused(true);
              }}
              onChange={(e) => handleChange(e.target.value)}
              onBlur={commitBlur}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
            />
            <span className={s.customUnit}>
              {unit} ({min}–{max})
              {previewText ? ` · ${previewText}` : ""}
            </span>
          </label>
        )}
      </div>
    </div>
  );
}

type Props = {
  online: boolean;
  readOnly: boolean;
  solo: SoloConfig;
  onChange: (next: SoloConfig) => void;
};

export function MuseumSettings({ online, readOnly, solo, onChange }: Props) {
  const heistDuration = solo.heistDuration ?? HEIST_TIME;
  const policeCount = solo.policeCount ?? 1;
  const paintings = solo.paintings ?? 4;
  const minSimilarity = solo.minSimilarity ?? 30;
  const museumSize = solo.museumSize ?? "medium";
  const npcCount = solo.npcCount ?? MUSEUM_SIZE_META[museumSize].visitors;

  return (
    <>
      <div className={s.train}>
        <span
          className={s.arenaThumb}
          style={{ backgroundImage: `url(${ARENA_VISUALS["museum-heist"].image})` }}
        />
        <div>
          <h3>Bảo Tàng Hoàng Gia</h3>
          <p>
            {online
              ? "Chia phe Cảnh sát và Siêu Trộm trà trộn giữa khách NPC trong bảo tàng 2 tầng có WC, Phòng Nhảy & Phòng Giam."
              : "Siêu Trộm trà trộn giữa khách NPC trong bảo tàng 2 tầng có WC, Phòng Nhảy & Phòng Giam đối đầu Cảnh sát."}
            {" "}Tráo đủ {paintings} tác phẩm (giống ≥ {minSimilarity}%) để mở Cửa Thoát Hiểm!
          </p>
          <div className={s.timing}>
            <span><Timer size={16} weight="fill" /> {formatHeistDuration(heistDuration)}</span>
            <span><ShieldCheck size={16} weight="fill" /> {policeCount} Cảnh sát</span>
            <span><Palette size={16} weight="fill" /> {paintings} tranh (≥{minSimilarity}%)</span>
            <span><Users size={16} weight="fill" /> {npcCount} NPC</span>
          </div>
        </div>
      </div>

      <div className={s.museumGrid}>
        <div className={s.ruleBlock} role="group" aria-label="Cỡ bản đồ">
          <span className={s.ruleTitle}>
            <Trophy weight="fill" size={15} /> Cỡ bản đồ
          </span>
          <div className={s.hpPills}>
            {museumSizeOptions.map((size) => (
              <button
                key={size}
                type="button"
                disabled={readOnly}
                aria-pressed={size === museumSize}
                onClick={() => {
                  playUi("pop");
                  const wasDefaultNpcs = npcCount === MUSEUM_SIZE_META[museumSize].visitors;
                  onChange({
                    ...solo,
                    museumSize: size,
                    ...(wasDefaultNpcs ? { npcCount: MUSEUM_SIZE_META[size].visitors } : {}),
                  });
                }}
              >
                {MUSEUM_SIZE_META[size].label} ({MUSEUM_SIZE_META[size].hint})
              </button>
            ))}
          </div>
        </div>

        <NumberRuleRow
          label="Thời gian chơi"
          icon={<Timer weight="fill" size={15} />}
          value={heistDuration}
          presets={durationOptions.map((d) => ({ value: d, label: durationPresetLabel(d) }))}
          range={DURATION_RANGE}
          step={10}
          unit="giây"
          readOnly={readOnly}
          preview={formatHeistDuration}
          onSelect={(n) => onChange({ ...solo, heistDuration: n })}
        />

        <NumberRuleRow
          label="Số Cảnh sát"
          icon={<ShieldCheck weight="fill" size={15} />}
          value={policeCount}
          presets={policeOptions.map((c) => ({ value: c, label: `${c}` }))}
          range={POLICE_RANGE}
          unit="người"
          readOnly={readOnly}
          onSelect={(n) => onChange({ ...solo, policeCount: n })}
        />

        <NumberRuleRow
          label="Số tranh cần tráo"
          icon={<Palette weight="fill" size={15} />}
          value={paintings}
          presets={paintingOptions.map((p) => ({ value: p, label: `${p}` }))}
          range={PAINTING_RANGE}
          unit="tác phẩm"
          readOnly={readOnly}
          onSelect={(n) => onChange({ ...solo, paintings: n })}
        />

        <NumberRuleRow
          label="Độ giống tranh tối thiểu"
          icon={<Palette weight="fill" size={15} />}
          value={minSimilarity}
          presets={similarityOptions.map((pct) => ({ value: pct, label: `${pct}%` }))}
          range={SIMILARITY_RANGE}
          step={5}
          unit="%"
          readOnly={readOnly}
          onSelect={(n) => onChange({ ...solo, minSimilarity: n })}
        />

        <NumberRuleRow
          label="Số NPC"
          icon={<Users weight="fill" size={15} />}
          value={npcCount}
          presets={npcOptions.map((n) => ({ value: n, label: `${n}` }))}
          range={NPC_RANGE}
          unit="NPC"
          readOnly={readOnly}
          onSelect={(n) => onChange({ ...solo, npcCount: n })}
        />
      </div>
    </>
  );
}
