import type {TouchInput} from "../input-sources";
import styles from "../block-duel.module.css";
export default function TouchControls({playing,input}:{playing:boolean;input:TouchInput}) {
  return <div className={styles.touch} aria-label="Điều khiển cảm ứng">{([["left","Trái"],["ccw","Xoay trái"],["cw","Xoay phải"],["rotate180","180°"],["right","Phải"],["hold","Giữ"],["down","Xuống mềm"],["drop","Thả chốt"]] as const).map(([action,label])=><button key={action} disabled={!playing}
    onPointerDown={event=>{
      if(event.button!==0) return;
      event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
      input.press(action,`pointer:${event.pointerId}`);
    }}
    onPointerUp={event=>input.release(`pointer:${event.pointerId}`)}
    onPointerCancel={event=>input.release(`pointer:${event.pointerId}`)}
    onLostPointerCapture={event=>input.release(`pointer:${event.pointerId}`)}
    onContextMenu={event=>event.preventDefault()}
    onClick={event=>{if(event.detail===0) {input.press(action,"activate");input.release("activate");}}}
  >{label}</button>)}</div>;
}
