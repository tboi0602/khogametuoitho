import { HourglassMedium } from "@phosphor-icons/react";
import type { DubView } from "../../logic/types";
import { clock } from "../components/use-clip-time";
import game from "../game.module.css";
import styles from "./pack.module.css";

/** What a guest sees while the host prepares the clip: progress, then the script as it is edited. */
export function PackWaiting({ view }: { view: DubView }) {
  const host = view.players.find(p => p.id === view.hostId)?.name ?? "Chủ phòng";
  const roleOf = (id: string) => view.roles.find(r => r.id === id)?.name ?? "";
  return <div className={styles.waiting}>
    <HourglassMedium size={44} weight="duotone" />
    <h2>{host} đang chuẩn bị clip</h2>
    <p>{view.status || (view.video ? "Đang sửa lời thoại và vai. Máy sẽ chia vai ngẫu nhiên khi bắt đầu." : "Đang chọn video.")}</p>
    {view.lines.length > 0 && <ol className={styles.readonly}>
      {view.lines.map(line => <li key={line.id}><time>{clock(line.start)}</time><b>{roleOf(line.role)}</b><span>{line.vi || line.text}</span></li>)}
    </ol>}
    <p className={game.note}>Chuẩn bị micro nhé, lát nữa trình duyệt sẽ hỏi quyền dùng micro.</p>
  </div>;
}
