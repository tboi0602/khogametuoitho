import { useState } from "react";
import { TrophyIcon } from "@phosphor-icons/react/dist/ssr/Trophy";
import type { Result } from "../../logic/match";
import { WHITE } from "../../logic/settings";
import styles from "../table.module.css";

const signed = (points: number) => points > 0 ? `+${points}` : String(points);

export function ResultCard({ result, showWinner = false }: { result: Result; showWinner?: boolean }) {
  const rows = [...result.rows].sort((a, b) => (a.place ?? Infinity) - (b.place ?? Infinity));
  const winner = showWinner ? rows.find(({ id }) => id === result.winner) : undefined;
  return <section className={`room-card ${styles.result}`}>
    {winner ? (
      <header className={styles.winnerSummary}>
        <TrophyIcon size={32} weight="fill" aria-hidden="true" />
        <div>
          <span>Ván {result.number}{result.white ? ` · ${WHITE[result.white]}` : ""}</span>
          <h3>{winner.name} {result.white ? "tới trắng" : "về nhất"}</h3>
        </div>
      </header>
    ) : <h3>Ván {result.number}{result.white ? ` · ${WHITE[result.white]}` : ""}</h3>}
    <div className={styles.scoreScroll}><table>
      <thead><tr><th>Người chơi</th><th>Kết quả</th><th>Hạng / trắng</th><th>Chặt</th><th>Thối</th><th>Cóng</th><th>Tổng</th></tr></thead>
      <tbody>{rows.map(({ id, name, place, points, delta }) => <tr key={id}>
        <th scope="row">{name}</th>
        <td>{result.white ? place === 1 ? "Tới trắng" : "Thua tới trắng" : `Hạng ${place}`}</td>
        <td>{signed(points.rank)}</td><td>{signed(points.chop)}</td><td>{signed(points.rot)}</td>
        <td>{signed(points.cong)}</td><td>{signed(delta)}</td>
      </tr>)}</tbody>
    </table></div>
    {result.rot.length > 0 && <p>Thối {result.rot.map(({ label, points }) => `${label} (−${points})`).join(", ")}.</p>}
  </section>;
}

export function ScoreHistory({ results }: { results: Result[] }) {
  const [limit, setLimit] = useState(10);
  const totals = new Map<string, { name: string; points: number }>();
  for (const result of results) for (const { id, name, delta } of result.rows) {
    totals.set(id, { name, points: (totals.get(id)?.points ?? 0) + delta });
  }
  return <details className={`rules-disclosure ${styles.history}`}><summary>Lịch sử ván đấu</summary>
    {totals.size > 0 && <p>Tổng điểm · {[...totals.values()].map(({ name, points }) => `${name} ${signed(points)}`).join(" · ")}</p>}
    {results.length ? results.slice(0, limit).map((result) => <ResultCard key={result.number} result={result} />) : <p>Phòng chưa hoàn thành ván nào.</p>}
    {results.length > limit && <button type="button" className="button secondary" onClick={() => setLimit((current) => current + 10)}>Xem ván trước</button>}
  </details>;
}
