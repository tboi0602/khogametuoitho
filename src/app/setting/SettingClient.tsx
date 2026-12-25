"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { games, type GameCatalogItem } from "@/games/catalog";
import { connectionOf } from "@/games/connections";
import { available, type Policy } from "@/core/release/policy";
import { refreshPolicy } from "@/core/release/client";
import {
  connectionChoices,
  pickConnection,
  type Connection,
  type Connections,
} from "@/core/network/connection-options";
import styles from "./setting.module.css";

const CONNECTION_NAMES: Record<Connection, string> = { p2p: "P2P", cloud: "Cloud" };

/** Said under a game whose cloud room holds fewer people than the game does. */
function seatNote({ id, maxPlayers }: GameCatalogItem) {
  const seats = connectionOf(id)?.cloud?.seats;
  return seats !== undefined && seats < maxPlayers
    ? `Cloud tối đa ${seats} người, đông hơn vẫn chạy P2P`
    : null;
}

export default function SettingClient() {
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [policy, setPolicy] = useState<Policy>({});
  const [connections, setConnections] = useState<Connections>({});
  const [busy, setBusy] = useState(false);
  const [busyGame, setBusyGame] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/settings/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", password }),
      });
      if (res.status === 404) {
        setError(
          "API xác thực chỉ chạy trên Cloudflare Worker (npm run preview:cloudflare hoặc bản production).",
        );
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Mật khẩu không đúng.");
        return;
      }
      setPolicy(data?.policy ?? {});
      setConnections(data?.connections ?? {});
      setUnlocked(true);
      setNotice("Đã mở khóa quản trị.");
    } catch {
      setError("Không kết nối được tới máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function chooseConnection(id: string, connection: Connection) {
    if (busyGame) return;
    setBusyGame(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/settings/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connection", password, game: id, connection }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 403) {
          setUnlocked(false);
          setPassword("");
        }
        setError(data?.error || "Không thể đổi cách kết nối.");
        return;
      }
      setConnections(data?.connections ?? {});
      const name = games.find((g) => g.id === id)?.name ?? id;
      setNotice(`${name} dùng ${CONNECTION_NAMES[connection]} từ phòng tạo mới.`);
    } catch {
      setError("Mất kết nối tới máy chủ.");
    } finally {
      setBusyGame(null);
    }
  }

  async function toggleGame(id: string, nextOpen: boolean) {
    if (busyGame) return;
    setBusyGame(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/settings/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle",
          password,
          game: id,
          open: nextOpen,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 403) {
          setUnlocked(false);
          setPassword("");
        }
        setError(data?.error || "Không thể cập nhật trạng thái game.");
        return;
      }
      setPolicy(data?.policy ?? {});
      void refreshPolicy();
      const name = games.find((g) => g.id === id)?.name ?? id;
      setNotice(nextOpen ? `Đã bật ${name}.` : `Đã tắt ${name}.`);
    } catch {
      setError("Mất kết nối tới máy chủ.");
    } finally {
      setBusyGame(null);
    }
  }

  function lock() {
    setUnlocked(false);
    setPassword("");
    setPolicy({});
    setConnections({});
    setError("");
    setNotice("");
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/">← Kho game</Link>
        <span>Cài đặt</span>
      </header>

      {!unlocked ? (
        <section className={styles.card}>
          <h1>Khu vực quản trị</h1>
          <p className={styles.sub}>
            Nhập mật khẩu quản trị để mở khóa.
          </p>
          <form onSubmit={handleUnlock} className={styles.form}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu..."
              autoComplete="current-password"
              required
              disabled={busy}
            />
            <button type="submit" className={styles.primary} disabled={busy}>
              {busy ? "Đang kiểm tra…" : "Mở khóa"}
            </button>
          </form>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </section>
      ) : (
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h1>Game và kết nối</h1>
              <p className={styles.sub}>
                Bật/tắt game có hiệu lực ngay. Đổi kết nối áp dụng cho phòng tạo mới.
              </p>
              <p className={styles.sub}>
                P2P: máy chủ phòng làm máy chủ. Cloud: trận đi qua máy chủ Cloudflare.
                Sảnh chờ và mic luôn là P2P.
              </p>
            </div>
            <button type="button" className={styles.lockBtn} onClick={lock}>
              Khóa lại
            </button>
          </div>

          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className={styles.notice}>
              {notice}
            </p>
          )}

          <ul className={styles.list}>
            {games.map((g) => {
              const isOpen = available(policy, g.id).keys.length > 0;
              const loading = busyGame === g.id;
              const choices = connectionChoices(g.id);
              const connection = pickConnection(g.id, connections[g.id]);
              const note = seatNote(g);
              return (
                <li key={g.id} className={styles.item} data-open={isOpen}>
                  <div className={styles.lead}>
                    <img
                      className={styles.avatar}
                      src={`/games/${g.id}/cover-640.webp`}
                      alt=""
                      width={56}
                      height={42}
                      loading="lazy"
                    />
                    <div className={styles.info}>
                      <strong>{g.name}</strong>
                      <small>
                        {g.genre} · {g.players}
                      </small>
                      {note && <small>{note}</small>}
                    </div>
                  </div>
                  <div className={styles.controls}>
                    {choices.length > 1 ? (
                      <div className={styles.segments} role="group" aria-label={`Kết nối của ${g.name}`}>
                        {choices.map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            aria-pressed={connection === choice}
                            disabled={loading}
                            onClick={() => {
                              if (connection !== choice) void chooseConnection(g.id, choice);
                            }}
                          >
                            {CONNECTION_NAMES[choice]}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className={styles.onlyMode}>Chỉ P2P</span>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOpen}
                      aria-label={`${isOpen ? "Tắt" : "Bật"} ${g.name}`}
                      className={styles.switch}
                      disabled={loading}
                      onClick={() => toggleGame(g.id, !isOpen)}
                    >
                      <span className={styles.thumb} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
