import type {DuelView} from "../../logic/versus/types";
import styles from "../block-duel.module.css";

export default function MatchOverlay({view,playerId,onRematch,onExit}:{view:DuelView|null;playerId:string;onRematch:()=>void;onExit:()=>void}) {
  const phase=view?.phase??"loading";
  const spectating=phase==="playing" && view?.eliminated;
  if(phase==="playing"&&!spectating) return null;
  const winnerId=phase==="finished" ? view?.winner : view?.roundWinner;
  const winnerName=winnerId===playerId ? "Bạn" : view?.opponents.find(opponent=>opponent.player.id===winnerId)?.player.name??"Đối thủ";
  const heading=phase==="loading" ? "Chờ tải xong…" : phase==="countdown" ? Math.max(1,Math.ceil(view?.nextIn??3)) : spectating ? view?.withdrawn ? "Đã bỏ cuộc" : "Đã bị loại" : winnerId ? `${winnerName} thắng${phase==="finished" ? " trận" : " ván"}!` : "Hòa ván";
  const reason=view?.reason==="disconnect" ? "Đối thủ đã mất kết nối. " : view?.reason==="surrender" ? "Trận kết thúc do bỏ cuộc. " : "";
  const description=phase==="loading" ? `Đợi ${view?.total??2} người tải xong màn chơi.` : phase==="countdown" ? "Cùng chuỗi khối. Sẵn sàng!" : spectating ? view?.withdrawn ? `Bạn có thể xem ${view.alive} người còn lại.` : `Hạng ${view?.placement??"–"}. Đang xem ${view?.alive??0} người còn lại; bạn trở lại ở ván sau.` : `${reason}${phase==="round-end" ? `Ván mới sau ${Math.max(1,Math.ceil(view?.nextIn??2))} giây.` : `Bạn thắng ${view?.wins??0}/${view?.target??3} ván.`}`;
  return <div className={styles.overlay} role="status"><h2>{heading}</h2><p>{description}</p>
    {phase==="finished"&&<>{view?.canRematch&&<button className="button primary" disabled={view.rematch} onClick={onRematch}>{view.rematch ? "Đã sẵn sàng" : "Tái đấu"}</button>}
      <small>{view?.canRematch ? `${view.rematchReady}/${view.rematchRequired} người đồng ý tái đấu.` : "Rời phòng để bắt đầu một trận mới."}</small>
      <button className={styles.leaveResult} onClick={onExit}>Rời phòng</button>
    </>}
  </div>;
}
