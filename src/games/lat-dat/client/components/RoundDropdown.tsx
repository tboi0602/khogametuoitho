"use client";
import { useEffect, useId, useRef, useState } from "react";
import { CaretDown, Check, Trophy } from "@phosphor-icons/react";
import s from "./customizer.module.css";

type Props = {
  value: number;
  options: readonly number[];
  disabled?: boolean;
  onChange: (value: number) => void;
};

/** Custom-styled round count dropdown replacing the native browser select. */
export function RoundDropdown({ value, options, disabled, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className={s.dropdown} data-open={open}>
      <button
        type="button"
        className={s.dropdownTrigger}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Trophy weight="fill" size={17} />
        <span>{value} ván</span>
        <CaretDown weight="bold" size={15} className={s.dropdownCaret} />
      </button>
      {open && !disabled && (
        <div id={listId} role="listbox" aria-label="Số ván cần thắng" className={s.dropdownMenu}>
          {options.map((n) => {
            const selected = n === value;
            return (
              <button
                key={n}
                type="button"
                role="option"
                aria-selected={selected}
                className={s.dropdownItem}
                data-selected={selected}
                onClick={() => {
                  onChange(n);
                  setOpen(false);
                }}
              >
                <span>{n} ván</span>
                {selected && <Check weight="bold" size={15} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
