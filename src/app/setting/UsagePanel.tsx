"use client";

import { useEffect, useState } from "react";
import type { Usage, UsageItem } from "../../../cloudflare/cf-usage";
import { size } from "./ResourcesPanel";
import styles from "./resources.module.css";

const call = (fresh: boolean) =>
  fetch("/api/account/settings/resources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "usage", fresh }),
  });

const count = (value: number) => Math.round(value).toLocaleString("vi-VN");
const amount = (item: UsageItem, value: number) =>
  item.unit === "bytes" ? size(value) : item.unit === "decimalBytes" ? `${(value / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} GB` : count(value);
const PERIOD: Record<UsageItem["period"], string> = { day: "hôm nay", month: "tháng này", now: "hiện tại" };

/** How much of Cloudflare's free plan the whole site has used: Workers, Durable Objects, R2, AI, TURN. */
export default function UsagePanel() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const res = await call(fresh > 0).catch(() => null);
      const answer = await res?.json().catch(() => null);
      if (!alive) return;
      if (res?.ok && answer?.usage) { setUsage(answer.usage); setError(""); }
      else setError(answer?.error || answer?.message || "Không tải được số liệu Cloudflare.");
      setBusy(false);
    })();
    return () => { alive = false; };
  }, [fresh]);

  return (
    <section className={styles.panel} aria-busy={busy}>
      <div className={styles.head}>
        <div>
          <h1>Mức dùng Cloudflare</h1>
          <p className={styles.sub}>Cả hệ thống so với gói miễn phí. Mức theo ngày tính lại lúc 7 giờ sáng (0 giờ UTC), mức theo tháng tính lại ngày 1.</p>
        </div>
        <button type="button" className={styles.reload} disabled={busy} onClick={() => { setBusy(true); setFresh(n => n + 1); }}>{busy ? "Đang tải…" : "Tải lại"}</button>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {usage && !usage.configured && <p className={styles.error}>Worker chưa có token đọc số liệu Cloudflare (TURN_ANALYTICS_API_TOKEN, quyền Account Analytics: Read).</p>}
      {usage && <ul className={styles.meters}>
        {usage.items.map(item => {
          const percent = item.used === null ? 0 : Math.min(100, Math.round((item.used / item.limit) * 1000) / 10);
          return <li key={item.id} data-level={item.used === null ? "unknown" : percent >= 90 ? "full" : percent >= 70 ? "high" : "ok"}>
            <div className={styles.meterHead}>
              <strong>{item.label}</strong>
              <span>{item.used === null ? "chưa đọc được" : `${amount(item, item.used)} / ${amount(item, item.limit)} · ${percent}%`} <small>{PERIOD[item.period]}</small></span>
            </div>
            <i><span style={{ width: `${percent}%` }} /></i>
            {item.error ? <small className={styles.meterNote}>{item.error}</small> : item.note && <small className={styles.meterNote}>{item.note}</small>}
          </li>;
        })}
      </ul>}
      {usage && <p className={styles.sub}>Đọc lúc {new Date(usage.checkedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}. Số liệu của Cloudflare có thể chậm vài phút.</p>}
    </section>
  );
}
