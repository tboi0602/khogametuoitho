import type {State} from "../../logic/types";
import PiecePreview from "../components/PiecePreview";
import styles from "./lab.module.css";

export default function LabPieceQueue({state}:{state:State}) {
  return <div className={styles.pieceQueue}><div><strong>Giữ khối · C</strong><PiecePreview kind={state.held} dim={state.heldUsed}/><small>{state.heldUsed ? "Đã dùng hold lượt này" : "Có thể hold"}</small></div><div><strong>Tiếp theo</strong><div>{state.queue.slice(0,5).map((kind,i)=><PiecePreview key={i} kind={kind}/>)}</div></div></div>;
}
