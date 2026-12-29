"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminClip, AdminFile, AdminRoom, Resources } from "../../../cloudflare/dub-admin";
import styles from "./resources.module.css";

const callResources = (body: Record<string, unknown>) =>
  fetch("/api/account/settings/resources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify(body),
  });

/** 1 234 567 bytes → "1,2 MB". */
export function size(bytes: number) {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value.toLocaleString("vi-VN", { maximumFractionDigits: unit ? 1 : 0 })} ${units[unit]}`;
}
const when = (ms: number | null) => ms ? new Date(ms).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "không rõ";
/** At most this many targets per request, as the Worker allows. */
const BATCH = 50;

/** "Tài nguyên": everything the site keeps in R2, for the admin to look over and delete. */
export default function ResourcesPanel() {
  const [data, setData] = useState<Resources | null>(null);
  const [busy, setBusy] = useState(true);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const run = useCallback(async (body: Record<string, unknown>) => {
    const res = await callResources(body);
    const answer = await res.json().catch(() => null);
    if (!res.ok || !answer?.resources) throw new Error(answer?.error || answer?.message || "Máy chủ chưa trả lời được.");
    setData(answer.resources);
    return answer as { removed?: number };
  }, []);

  const load = useCallback(async () => {
    setBusy(true); setError("");
    try { await run({ action: "list" }); } catch (failure) { setError(failure instanceof Error ? failure.message : "Không tải được."); }
    finally { setBusy(false); }
  }, [run]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const res = await callResources({ action: "list" }).catch(() => null);
      const answer = await res?.json().catch(() => null);
      if (!alive) return;
      if (res?.ok && answer?.resources) setData(answer.resources);
      else setError(answer?.error || answer?.message || "Không tải được danh sách tài nguyên.");
      setBusy(false);
    })();
    return () => { alive = false; };
  }, []);

  async function remove(targets: string[], label: string) {
    setBusy(true); setError(""); setNotice(""); setConfirm("");
    try {
      let removed = 0;
      for (let i = 0; i < targets.length; i += BATCH) removed += (await run({ action: "delete", targets: targets.slice(i, i + BATCH) })).removed ?? 0;
      setNotice(`Đã xoá ${label} (${removed} file).`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không xoá được.");
    } finally { setBusy(false); }
  }
  /** First press asks, second press deletes. */
  const deleteButton = (id: string, targets: string[], label: string, text = "Xoá") => (
    <button type="button" className={styles.delete} data-confirm={confirm === id || undefined} disabled={busy}
      onClick={() => (confirm === id ? void remove(targets, label) : setConfirm(id))}>
      {confirm === id ? "Bấm lần nữa để xoá" : text}
    </button>
  );

  const percent = data ? Math.min(100, Math.round((data.used / data.cap) * 1000) / 10) : 0;
  return (
    <section className={styles.panel} aria-busy={busy}>
      <div className={styles.head}>
        <div>
          <h1>Tài nguyên</h1>
          <p className={styles.sub}>Video, giọng thu và nhạc nền của Lồng Tiếng đang lưu trên R2. Xoá rồi không lấy lại được.</p>
        </div>
        <button type="button" className={styles.reload} disabled={busy} onClick={() => void load()}>{busy ? "Đang tải…" : "Tải lại"}</button>
      </div>

      {data && <div className={styles.usage}>
        <div><b>{size(data.used)}</b> / {size(data.cap)} <span>({percent}%)</span></div>
        <i><span style={{ width: `${percent}%` }} data-high={percent > 80 || undefined} /></i>
      </div>}
      {data?.truncated && <p className={styles.error}>Kho có quá nhiều file, danh sách dưới đây chưa đủ.</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {notice && <p role="status" className={styles.notice}>{notice}</p>}

      {data && <>
        <Group title="Clip đã chuẩn bị" count={data.clips.length} note="Người chơi lưu trong tài khoản. Tự xoá 2 ngày sau khi chơi, hoặc 30 ngày nếu chưa chơi.">
          {data.clips.map((clip: AdminClip) => <li key={clip.prefix} className={styles.row}>
            {clip.thumb ? <img className={styles.thumb} src={clip.thumb} alt="" loading="lazy" /> : <span className={styles.thumb} />}
            <div className={styles.info}>
              <strong>{clip.title || "Clip chưa đặt tên"}</strong>
              <small>{clip.owner ? `Của ${clip.owner}` : `Tài khoản mã ${clip.account.slice(0, 6)}`} · {size(clip.bytes)} · {clip.files} file · {clip.lines} câu</small>
              <small>Lưu {when(clip.savedAt)} · {clip.playedAt ? `chơi lần cuối ${when(clip.playedAt)}` : "chưa chơi"}</small>
            </div>
            {deleteButton(clip.prefix, [clip.prefix], `clip "${clip.title}"`)}
          </li>)}
        </Group>

        <Group title="File phòng chơi" count={data.rooms.length} note="Video, nhạc và giọng thu của từng ván. Tự xoá sau 24 giờ."
          action={data.rooms.length > 1 && deleteButton("all-rooms", data.rooms.map(r => r.prefix), "tất cả file phòng", "Xoá tất cả")}>
          {data.rooms.map((room: AdminRoom) => <li key={room.prefix} className={styles.row}>
            <div className={styles.info}>
              <strong>Phòng lúc {when(room.uploadedAt)}</strong>
              <small>{size(room.bytes)} · {room.files} file · {room.takes} giọng thu{room.music ? " · có nhạc nền" : ""}{room.video ? "" : " · không còn video"}</small>
            </div>
            {room.video && <a className={styles.view} href={`/api/dub/file/${room.video}`} target="_blank" rel="noreferrer">Xem video</a>}
            {deleteButton(room.prefix, [room.prefix], "file của phòng này")}
          </li>)}
        </Group>

        {data.others.length > 0 && <Group title="File khác" count={data.others.length} note="Nằm ngoài các thư mục quen thuộc.">
          {data.others.map((file: AdminFile) => <li key={file.key} className={styles.row}>
            <div className={styles.info}><strong className={styles.key}>{file.key}</strong><small>{size(file.bytes)} · {when(file.uploadedAt)}</small></div>
            {deleteButton(file.key, [file.key], file.key)}
          </li>)}
        </Group>}
      </>}
    </section>
  );
}

function Group({ title, count, note, action, children }: { title: string; count: number; note: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <div className={styles.group}>
    <div className={styles.groupHead}>
      <div><h2>{title} <span>{count}</span></h2><p className={styles.sub}>{note}</p></div>
      {action}
    </div>
    {count ? <ul className={styles.list}>{children}</ul> : <p className={styles.empty}>Không có gì.</p>}
  </div>;
}
