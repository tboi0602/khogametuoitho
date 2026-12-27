"use client";
import { useRef, useState } from "react";
import { Check } from "@phosphor-icons/react";
import { playUi } from "../audio/engine";
import { RuleDropdown } from "./RuleDropdown";
import s from "./arena-picker.module.css";

export function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (!mins) return rem + " giây";
  return mins + " phút" + (rem ? " " + rem + " giây" : "");
}

type Props = {
  value: number;
  label: string;
  unit: string;
  options: readonly number[];
  range: readonly [number, number];
  disabled?: boolean;
  tenths?: boolean;
  format?: (n: number) => string;
  onChange: (n: number) => void;
};

export function NumberRule({ value, label, unit, options, range, disabled, tenths, format, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [min, max] = range;
  const raw = draft?.replace(",", ".") ?? "";
  const valid = (tenths ? /^\d+(\.\d)?$/ : /^\d+$/).test(raw) && +raw >= min && +raw <= max;
  const hint = min + "–" + max + " " + unit;
  function select(n: number) {
    if (!disabled && n !== value) {
      playUi("pop");
      onChange(n);
    }
  }
  function finish(save: boolean, focus: boolean) {
    if (save && valid) select(Number(raw));
    setDraft(null);
    if (focus) requestAnimationFrame(() => root.current?.querySelector("button")?.focus({ preventScroll: true }));
  }
  return (
    <div ref={root}>
      {label}
      {draft !== null && !disabled ? (
        <div
          className={s.numberEditor}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) finish(true, false);
          }}
        >
          <input
            autoFocus
            inputMode={tenths ? "decimal" : "numeric"}
            aria-label={label + " · " + hint}
            aria-invalid={!valid}
            value={draft}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== "Escape") return;
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") finish(false, true);
              else if (valid) finish(true, true);
            }}
          />
          <span>{hint}</span>
          <button
            type="button"
            aria-label={"Áp dụng " + label}
            disabled={!valid}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => finish(true, true)}
          >
            <Check weight="bold" size={16} />
          </button>
        </div>
      ) : (
        <RuleDropdown
          label={label}
          value={value}
          options={options}
          disabled={disabled}
          onChange={select}
          format={format ?? ((n) => n + " " + unit)}
          onCustom={() => setDraft(value >= min ? String(value).replace(".", ",") : "")}
        />
      )}
    </div>
  );
}
