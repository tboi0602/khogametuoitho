import { HourglassMedium } from "@phosphor-icons/react";
import type { DubView } from "../../logic/types";
import { clock } from "../components/use-clip-time";
import { ClipCards } from "./ClipCards";
import styles from "./pack.module.css";

/**
 * What a guest sees while the host prepares the clip, as it happens: the host's clip cards while they
 * choose, progress while a video uploads, then the script and who plays each role as they are edited.
 */
export function PackWaiting({ view }: { view: DubView }) {
  const host = view.players.find(p => p.id === view.hostId)?.name ?? "Chủ phòng";
  const roleOf = (id: string) => view.roles.find(r => r.id === id)?.name ?? "";
  const who = (roleId: string) => view.players.find(p => p.id === view.picks[roleId])?.name;
  const choosing = !view.video;
  const picked = Object.keys(view.picks).length > 0;
  return <div className={styles.waiting}>
    <header className={styles.uploadHead}>
      <div>
        <h2><HourglassMedium size={26} weight="duotone" /> {host} đang {choosing ? "chọn clip" : "chuẩn bị clip"}</h2>
        <p>{view.status || (choosing
          ? (view.shelf.clips.length ? "Đây là các clip chủ phòng đã chuẩn bị. Bạn thấy ngay clip được chọn." : "Đang chọn video.")
          : picked ? "Đang sửa lời thoại và vai. Vai đã giao hiện bên dưới, vai còn lại máy chia ngẫu nhiên." : "Đang sửa lời thoại và vai. Máy sẽ chia vai ngẫu nhiên khi bắt đầu.")}</p>
      </div>
    </header>
    {choosing && view.shelf.clips.length > 0 && <ClipCards clips={view.shelf.clips} picking={view.shelf.picking} chooser={host} />}
    {!choosing && view.roles.length > 0 && <ul className={styles.castList} aria-label="Vai">
      {view.roles.filter(role => view.lines.some(l => l.role === role.id)).map(role => <li key={role.id} data-picked={who(role.id) ? true : undefined}>
        <b>{role.name}</b><span>{who(role.id) ?? "Ngẫu nhiên"}</span>
      </li>)}
    </ul>}
    {view.lines.length > 0 && <ol className={styles.readonly}>
      {view.lines.map(line => <li key={line.id}><time>{clock(line.start)}</time><b>{roleOf(line.role)}</b><span>{line.vi || line.text}</span></li>)}
    </ol>}
  </div>;
}
