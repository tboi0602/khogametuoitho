"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import s from "./customizer.module.css";

type Props<T extends string | number> = {
  value: T;
  options: readonly T[];
  disabled?: boolean;
  onChange: (value: T) => void;
  label: string;
  format: (n: T) => string;
  onCustom?: () => void;
};

export function RuleDropdown<T extends string | number>({
  value,
  options,
  disabled,
  onChange,
  label,
  format,
  onCustom,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const listId = useId();
  const custom = !options.includes(value);
  const expanded = open && !disabled;
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect(),
        list = menu.current;
      if (!rect || !list) return;
      const above = rect.top - 16,
        below = innerHeight - rect.bottom - 16;
      const up = below < list.scrollHeight && above > below;
      list.style.top = up ? "auto" : "calc(100% + 6px)";
      list.style.bottom = up ? "calc(100% + 6px)" : "auto";
      list.style.maxHeight = Math.min(254, Math.max(92, up ? above : below)) + "px";
      list.style.left = Math.min(0, innerWidth - rect.left - list.offsetWidth - 12) + "px";
    };
    place();
    const selected = menu.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    selected?.focus({ preventScroll: true });
    if (selected && menu.current) menu.current.scrollTop = selected.offsetTop - menu.current.clientHeight / 2;
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [expanded]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
    event.preventDefault();
    if (!expanded) {
      setOpen(true);
      return;
    }
    const items = Array.from(menu.current!.querySelectorAll("button"));
    const index = items.findIndex((n) => n === document.activeElement);
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? items.length - 1
          : (index + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }
  return (
    <div
      ref={root}
      className={s.dropdown}
      data-open={expanded}
      onKeyDown={navigate}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={s.dropdownTrigger}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={expanded}
        aria-label={label + " · " + format(value)}
        aria-controls={expanded ? listId : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{format(value)}</span>
        <CaretDown weight="bold" size={15} className={s.dropdownCaret} />
      </button>
      {expanded && (
        <div ref={menu} id={listId} role="listbox" aria-label={label} className={s.dropdownMenu}>
          {options.map((n) => (
            <button
              key={n}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={n === value}
              className={s.dropdownItem}
              data-selected={n === value}
              onClick={() => {
                onChange(n);
                close();
              }}
            >
              <span>{format(n)}</span>
              {n === value && <Check weight="bold" size={15} />}
            </button>
          ))}
          {onCustom && (
            <button
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={custom}
              className={s.dropdownItem}
              data-selected={custom}
              onClick={() => {
                setOpen(false);
                onCustom();
              }}
            >
              <span>Khác</span>
              {custom && <Check weight="bold" size={15} />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
