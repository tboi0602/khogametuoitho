import { Check, Flag, MagnifyingGlass, WifiSlash } from "@phosphor-icons/react";
import type { Hud } from "./session";
import game from "../game.module.css";
import ui from "../components/solo.module.css";
import board from "../components/fighters.module.css";
import s from "./school.module.css";

export function SchoolHud({ hud: h, self }: { hud: Hud; self: string }) {
  const time = String(Math.floor(h.seconds / 60)).padStart(2, "0") + ":" + String(h.seconds % 60).padStart(2, "0");

  // Seeker blindfolded at the Flagpole counting childhood 5 -> 10 -> 15 -> ... -> 100!
  if (h.blind) {
    return (
      <div className={ui.hud}>
        <div className={s.count}>
          <div className={ui.center}>
            <strong key={h.count}>{h.count}</strong>
            <b>Bịt mắt tại Cột Cờ · Đếm 5, 10, 15 … 100!</b>
            <div
              style={{
                width: "min(320px, 72vw)",
                height: 10,
                borderRadius: 999,
                background: "rgba(255,255,255,0.18)",
                overflow: "hidden",
                margin: "12px auto 0",
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, h.count)}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #fbbf24, #f97316)",
                  transition: "width 0.2s ease",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const rows = [...h.scores].sort((a, b) => Number(b.id === self) - Number(a.id === self));
  const statusBanner = h.stunned
    ? "Choáng! Bạn vừa bị choáng — chờ hồi tỉnh!"
    : h.carryingName && h.seeking
      ? `Đang khiêng ${h.carryingName} — Đưa về Cột Cờ!`
      : h.carried
        ? "Đang bị khiêng về Cột Cờ · Chờ đồng đội chạm/ủi giải cứu!"
        : h.jailed
          ? "Đang bị giữ tại Cột Cờ · Chờ đồng đội chạy tới chạm cứu!"
          : h.phase === "hide"
            ? `Đang đếm: ${h.count} / 100 · Mau đi trốn!`
            : h.seeking
              ? "Đang đi tìm · Bắt & khiêng về Cột Cờ!"
              : "Đang trốn · Chạm bạn ở Cột Cờ để giải cứu!";

  return (
    <div className={ui.hud}>
      <aside
        className={board.board}
        data-fighter-board
        data-train="true"
        data-museum="true"
        data-many={rows.length > 4}
        aria-label="Bảng đấu"
      >
        <header>
          <strong>Trốn Tìm</strong>
          <span>Ván {h.round}</span>
        </header>
        <ul>
          {rows.map((p) => (
            <li key={p.id} data-self={p.id === self} data-out={p.jailed}>
              <span className={board.avatar} style={{ backgroundImage: 'url("' + h.avatars.get(p.id) + '")' }}>
                {p.jailed && (
                  <b>
                    <Check weight="bold" />
                  </b>
                )}
              </span>
              <div className={board.data}>
                <div className={board.line}>
                  {p.away && <WifiSlash weight="bold" aria-label="Mất kết nối" />}
                  <strong title={p.name}>{p.name}</strong>
                  <b>{p.id === h.seeker ? "Đi tìm" : p.carried ? "Bị khiêng" : p.jailed ? "Ở Cột Cờ" : "Đang trốn"}</b>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      <time className={ui.raceClock} role="timer" aria-label={"Còn " + time}>
        {h.phase === "hide" ? `${h.count}/100` : time}
      </time>

      <span className={s.role}>{statusBanner}</span>

      {h.event && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 128,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "6px 16px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.82)",
            color: "#fef08a",
            fontWeight: 800,
            fontSize: 14,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {h.event.text}
        </div>
      )}

      <aside className={ui.museumProgress + " " + s.progress} data-school aria-label="Tiến trình bắt về Cột Cờ">
        <div className={ui.museumProgressHead}>
          {h.carryingName ? <Flag weight="fill" size={22} /> : <MagnifyingGlass weight="bold" size={22} />}
          Đưa về Cột Cờ
        </div>
        <div className={ui.museumProgressValue}>
          <strong>{h.found}</strong>
          <small>/ {h.total} bạn</small>
        </div>
        <div className={ui.museumProgressTrack} aria-hidden="true">
          <i style={{ width: (100 * h.found) / Math.max(h.total, 1) + "%" }} />
        </div>
      </aside>

      {!h.jailed && !h.carried && <span className={game.crosshair} />}

      {/* Always-visible 3D floating interaction buttons anchored right above nearby interactable objects */}
      {h.prompts.map((p) => (
        <span
          key={p.id}
          className={ui.notionPill}
          data-tone={p.tone === "green" ? "green" : undefined}
          style={{
            position: "fixed",
            left: `${p.x}%`,
            top: `${p.y}%`,
            transform: "translate(-50%, -100%)",
            pointerEvents: "none",
            zIndex: 12,
            boxShadow: "0 4px 14px rgba(15, 23, 42, 0.35)",
          }}
        >
          {p.key && <kbd>{p.key}</kbd>}
          {p.label}
        </span>
      ))}

      {(h.panel || h.seat || h.tag || h.nearFlag || h.holdingProp) && (
        <div className={ui.museumNotion}>
          {h.holdingProp && (
            <span className={ui.notionPill} data-tone="green">
              <kbd>F</kbd>Ném {h.holdingProp} gây choáng
            </span>
          )}
          {h.nearFlag && (
            <span className={ui.notionPill} data-tone="green">
              <kbd>F</kbd>Đặt vào Cột Cờ
            </span>
          )}
          {h.tag && (
            <span className={ui.notionPill} data-tone="green">
              <kbd>F</kbd>Bắt &amp; khiêng về Cột Cờ
            </span>
          )}
          {h.seat && (
            <span className={ui.notionPill}>
              <kbd>Q</kbd>
              {h.seat}
            </span>
          )}
          {h.panel && (
            <span className={ui.notionPill}>
              <kbd>E</kbd>
              {h.panel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
