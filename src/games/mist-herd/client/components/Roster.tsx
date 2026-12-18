"use client";
import { useState } from "react";
import {
  CaretDown,
  CaretUp,
  Compass,
  Footprints,
  Skull,
} from "@phosphor-icons/react";
import type { View } from "../../logic/rules";
import styles from "../game.module.css";

export function Roster({
  v,
  connectedIds,
}: {
  v: View;
  connectedIds?: readonly string[];
}) {
  const [open, setOpen] = useState(true);
  if (!v.roster || v.roster.length <= 1) return null;
  const connected = connectedIds ? new Set(connectedIds) : null;
  const onlineCount = connected
    ? v.roster.filter((p) => connected.has(p.id)).length
    : v.roster.length;

  return (
    <aside
      className={styles.roster}
      data-collapsed={!open}
      aria-label="Danh sách người chơi"
    >
      <button
        type="button"
        className={styles.rosterToggle}
        aria-expanded={open}
        aria-label={open ? "Ẩn danh sách người chơi" : "Hiện danh sách người chơi"}
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen((prev) => !prev);
        }}
      >
        <span>Người chơi</span>
        <b>
          {onlineCount}/{v.roster.length}
        </b>
        {open ? <CaretUp size={14} weight="bold" /> : <CaretDown size={14} weight="bold" />}
      </button>
      {open && (
        <ul>
          {v.roster.map((p) => {
            const left = connected ? !connected.has(p.id) : false;
            const ally = p.hunter === v.hunter;
            const roleLabel = p.hunter
              ? "Thợ săn"
              : p.spirit
                ? "Quỷ hươu"
                : "Hươu";
            return (
              <li
                key={p.id}
                data-ally={ally}
                data-dead={!p.alive || left}
                data-me={p.me}
              >
                <span className={styles.rosterIcon} aria-hidden="true">
                  {!p.alive ? (
                    <Skull size={15} weight="fill" />
                  ) : p.hunter ? (
                    <Compass size={15} weight="duotone" />
                  ) : (
                    <Footprints size={15} weight="duotone" />
                  )}
                </span>
                <span className={styles.rosterName}>
                  {p.name}
                  {p.me ? " (Bạn)" : ""}
                </span>
                <small className={styles.rosterTag}>
                  {left ? "Đã rời" : !p.alive ? "Đã chết" : roleLabel}
                </small>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
