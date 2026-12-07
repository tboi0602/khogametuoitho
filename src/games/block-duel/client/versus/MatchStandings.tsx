import type {DuelView,MatchStanding} from "../../logic/versus/types";
import styles from "../block-duel.module.css";
import {CaretDown} from "@phosphor-icons/react";

const LABELS:Record<MatchStanding["status"],string>={playing:"Đang chơi",eliminated:"Chờ ván sau",withdrawn:"Đã bỏ cuộc",disconnected:"Mất kết nối",winner:"Thắng trận",finished:"Kết thúc"};
export default function MatchStandings({view,playerId}:{view:DuelView|null;playerId:string}) {
  if(!view) return null;
  const finished=view.phase==="finished";
  return <details className={styles.matchStandings} open={finished}>
    <summary><CaretDown size={16} aria-hidden="true"/>{finished ? "Kết quả trận" : "Thống kê cả trận"}<span>{view.total} người · {view.round} ván</span></summary>
    <div className={styles.standingsScroll} role="region" aria-label="Bảng thành tích người chơi, có thể cuộn ngang" tabIndex={0} data-native-keys onKeyDown={event=>{
      if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();event.stopPropagation();
      const region=event.currentTarget;
      if(event.key==="Home") region.scrollLeft=0;
      else if(event.key==="End") region.scrollLeft=region.scrollWidth;
      else region.scrollLeft+=event.key==="ArrowRight" ? 80 : -80;
    }}>
      <table><caption>{finished ? "Thành tích cộng dồn qua các ván" : "Xếp theo số ván thắng. Thứ hạng sẽ chốt khi kết thúc trận."}</caption>
        <thead><tr><th scope="col">Hạng</th><th scope="col">Người chơi</th><th scope="col">Thắng</th><th scope="col">Gửi</th><th scope="col">Triệt tiêu</th><th scope="col">Nhận</th><th scope="col">APM</th><th scope="col">PPS</th></tr></thead>
        <tbody>{view.standings.map(row=><tr key={row.player.id} data-own={row.player.id===playerId}>
          <td>{row.rank??"–"}</td><th scope="row"><span className={styles.standingName} title={row.player.name}>{row.player.name}{row.player.id===playerId&&" · Bạn"}</span><small>{LABELS[row.status]}</small></th>
          <td>{row.wins}/{view.target}</td><td>{row.stats.sent}</td><td>{row.stats.cancelled}</td><td>{row.stats.received}</td><td>{row.apm===null ? "–" : row.apm.toFixed(1)}</td><td>{row.pps===null ? "–" : row.pps.toFixed(2)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>APM: hàng rác gửi mỗi phút. PPS: khối chốt mỗi giây. Tính theo thời gian thực chơi; không tính chờ, đếm ngược hoặc xem sau khi bị loại.</p>
  </details>;
}
