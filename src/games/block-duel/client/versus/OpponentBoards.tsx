"use client";
import {useEffect,useRef} from "react";
import type {OpponentView} from "../../logic/versus/types";
import {drawBoard} from "../rendering/board";
import styles from "../block-duel.module.css";

function OpponentBoard({opponent,target}:{opponent:OpponentView;target:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{if(canvas.current) drawBoard(canvas.current,opponent.board,false);},[opponent]);
  const out=opponent.eliminated||opponent.withdrawn;
  const status=opponent.disconnected ? "Mất kết nối" : opponent.withdrawn ? "Đã rời trận" : opponent.eliminated ? `Hạng ${opponent.placement??"–"}` : `${opponent.pending} rác chờ`;
  return <div className={styles.opponentCard} data-out={out}>
    <span className={styles.opponentName}>{opponent.player.name}</span>
    <span className={styles.opponentWins}>{opponent.wins}/{target} thắng</span>
    <canvas ref={canvas} width="300" height="600" aria-label={`Bàn của ${opponent.player.name}`}/>
    <span className={styles.opponentStatus}>{status}</span>
  </div>;
}

export default function OpponentBoards({opponents,target}:{opponents:OpponentView[];target:number}) {
  return <aside className={styles.opponents} aria-label="Các bàn đối thủ">
    <h2>Đối thủ <span>{opponents.length}</span></h2>
    <div className={styles.opponentGrid} data-count={opponents.length}>{opponents.map(opponent=><OpponentBoard key={opponent.player.id} opponent={opponent} target={target}/>)}</div>
    <p>Tự động chia rác.</p>
  </aside>;
}
