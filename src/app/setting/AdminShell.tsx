"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChartBar, CloudCheck, GameController, HardDrives, SquaresFour, Warning } from "@phosphor-icons/react";
import type { Usage, UsageItem } from "../../../cloudflare/cf-usage";
import { size } from "./ResourcesPanel";
import styles from "./dashboard.module.css";

export type SectionId = "overview" | "games" | "usage" | "resources";
const SECTIONS: { id: SectionId; label: string; icon: typeof SquaresFour }[] = [
  { id: "overview", label: "Tổng quan", icon: SquaresFour },
  { id: "games", label: "Game và kết nối", icon: GameController },
  { id: "usage", label: "Mức dùng Cloudflare", icon: ChartBar },
  { id: "resources", label: "Tài nguyên", icon: HardDrives },
];
const isSection = (value: string): value is SectionId => SECTIONS.some((s) => s.id === value);

type Props = { gamesOpen: number; gamesTotal: number; sections: Record<SectionId, ReactNode> };

/** The admin dashboard on /setting: a sidebar of sections, and the chosen one beside it. */
export default function AdminShell({ gamesOpen, gamesTotal, sections }: Props) {
  const [section, setSection] = useState<SectionId>("overview");
  // The address keeps the section (#games, #usage…) so a reload or a shared link opens it.
  useEffect(() => {
    const read = () => { const hash = location.hash.slice(1); setSection(isSection(hash) ? hash : "overview"); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (id: SectionId) => { history.replaceState(null, "", "#" + id); setSection(id); };
  return (
    <main className={styles.shell}>
      <header className={styles.top}>
        <Link href="/" className={styles.back}><ArrowLeft size={18} weight="bold" /> Kho game</Link>
        <div className={styles.brand}><span>Quản trị</span> Kho game tuổi thơ</div>
      </header>
      <nav className={styles.side} aria-label="Mục quản trị">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => go(id)}>
            <Icon size={20} weight={section === id ? "fill" : "bold"} /> {label}
          </button>
        ))}
      </nav>
      <div className={styles.content}>
        {section === "overview" ? <Overview gamesOpen={gamesOpen} gamesTotal={gamesTotal} go={go} /> : sections[section]}
      </div>
    </main>
  );
}

const pct = (item: UsageItem) => item.used === null ? null : Math.min(100, Math.round((item.used / item.limit) * 1000) / 10);
const short = (item: UsageItem) => item.used === null ? "—"
  : item.unit === "bytes" ? size(item.used)
  : item.unit === "decimalBytes" ? `${(item.used / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} GB`
  : Math.round(item.used).toLocaleString("vi-VN");

/** First glance: the few numbers that matter and anything close to a free-plan limit. */
function Overview({ gamesOpen, gamesTotal, go }: { gamesOpen: number; gamesTotal: number; go: (id: SectionId) => void }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const res = await fetch("/api/account/settings/resources", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ action: "usage" }),
      }).catch(() => null);
      const answer = await res?.json().catch(() => null);
      if (!alive) return;
      if (res?.ok && answer?.usage) setUsage(answer.usage); else setFailed(true);
    })();
    return () => { alive = false; };
  }, []);
  const item = (id: string) => usage?.items.find((i) => i.id === id);
  const tiles: { label: string; value: string; sub: string; go: SectionId; item?: UsageItem }[] = [
    { label: "Game đang bật", value: `${gamesOpen} / ${gamesTotal}`, sub: "Bật tắt trong Game và kết nối", go: "games" },
    ...(["workers", "r2-storage", "turn"] as const).flatMap((id) => {
      const it = item(id);
      if (!it) return [];
      const p = pct(it);
      return [{ label: it.label, value: short(it), sub: p === null ? "chưa đọc được" : `${p}% mức miễn phí ${it.period === "day" ? "hôm nay" : it.period === "month" ? "tháng này" : ""}`.trim(), go: it.id === "r2-storage" ? "resources" as const : "usage" as const, item: it }];
    }),
  ];
  const watch = usage?.items.filter((i) => (pct(i) ?? 0) >= 70) ?? [];
  const unread = usage?.items.filter((i) => i.used === null) ?? [];
  return (
    <>
      <section className={styles.hero}>
        <h1>Tổng quan</h1>
        <p>Tình hình cả hệ thống trên Cloudflare so với gói miễn phí.</p>
      </section>
      <div className={styles.tiles}>
        {tiles.map((t) => {
          const p = t.item ? pct(t.item) : null;
          return (
            <button key={t.label} type="button" className={styles.tile} data-level={p === null ? undefined : p >= 90 ? "full" : p >= 70 ? "high" : "ok"} onClick={() => go(t.go)}>
              <small>{t.label}</small>
              <b>{t.value}</b>
              {p !== null && <i><span style={{ width: `${p}%` }} /></i>}
              <span>{t.sub}</span>
            </button>
          );
        })}
        {!usage && !failed && <div className={styles.tile} aria-busy="true"><small>Cloudflare</small><b>…</b><span>Đang đọc số liệu</span></div>}
      </div>
      <section className={styles.card}>
        <h2><Warning size={20} weight="bold" /> Cần chú ý</h2>
        {failed && <p className={styles.bad}>Chưa đọc được số liệu Cloudflare.</p>}
        {usage && !watch.length && !unread.length && <p className={styles.good}><CloudCheck size={20} weight="bold" /> Mọi mức dùng đều dưới 70% gói miễn phí.</p>}
        {watch.length > 0 && <ul className={styles.watch}>
          {watch.map((i) => <li key={i.id}><b>{i.label}</b><span>{pct(i)}% {i.period === "day" ? "hôm nay" : i.period === "month" ? "tháng này" : ""}</span></li>)}
        </ul>}
        {unread.length > 0 && <p className={styles.muted}>{unread.length} mục chưa đọc được, xem lý do trong Mức dùng Cloudflare.</p>}
        <div className={styles.actions}>
          <button type="button" onClick={() => go("usage")}>Xem mức dùng Cloudflare</button>
          <button type="button" onClick={() => go("resources")}>Dọn dẹp tài nguyên</button>
        </div>
      </section>
    </>
  );
}
