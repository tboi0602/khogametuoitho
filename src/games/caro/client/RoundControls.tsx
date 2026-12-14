import { useRef } from "react";
import { Flag } from "@phosphor-icons/react";
import { starterIndex } from "../logic/rules";
import type { CaroView } from "../logic/types";
import styles from "./caro.module.css";

export function SurrenderButton({ view, actor, onConfirm }: {
  view: CaroView;
  actor: string;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const player = view.players.find(p => p.id === actor);
  const opponent = view.players.find(p => p.id !== actor);
  if (!player || !opponent) return null;
  return <>
    <button className={styles.surrender} onClick={() => dialog.current?.showModal()}>
      <Flag size={16} /> Đầu hàng
    </button>
    <dialog ref={dialog} className={styles.confirm} aria-labelledby="caro-surrender-title"
      onKeyDown={event => event.stopPropagation()}>
      <h2 id="caro-surrender-title">Đầu hàng ván {view.round}?</h2>
      <p>Nếu <strong>{player.name}</strong> đầu hàng, {opponent.name} sẽ thắng ván này và được cộng 1 điểm.</p>
      <div className={styles.settingsActions}>
        <button onClick={() => dialog.current?.close()}>Chơi tiếp</button>
        <button className={styles.leaveButton} onClick={() => {
          dialog.current?.close();
          onConfirm();
        }}>Xác nhận đầu hàng</button>
      </div>
    </dialog>
  </>;
}

export function RoundResult({ view, rematch }: { view: CaroView; rematch?: () => void }) {
  const winner = view.players.find(p => p.id === view.winnerId);
  const loser = view.players.find(p => p.id === view.surrenderedBy);
  const next = view.players[starterIndex(view.round + 1)];
  return <div className={styles.overlay}>
    <div className={styles.winNotice} role="status">
      <h2>{winner?.name} thắng!</h2>
      {loser && <p>{loser.name} đã đầu hàng.</p>}
      <p>Ván {view.round} · {view.moveCount} nước</p>
      <p>Ván sau <strong>{next?.name}</strong> đi trước.</p>
      <button disabled={!rematch} onClick={rematch}>{rematch ? "Chơi ván mới" : "Tạm khóa ván mới"}</button>
    </div>
  </div>;
}
