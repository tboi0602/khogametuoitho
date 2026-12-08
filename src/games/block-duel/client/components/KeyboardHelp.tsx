import {keyLabel,type Options} from "../options";
import styles from "../block-duel.module.css";
export default function KeyboardHelp({options,online=false}:{options:Options;online?:boolean}) {
  return <footer className={styles.help}><span><kbd>{keyLabel(options.keys.left)}</kbd><kbd>{keyLabel(options.keys.right)}</kbd> Di chuyển</span><span><kbd>{keyLabel(options.keys.cw)}</kbd><kbd>{keyLabel(options.keys.ccw)}</kbd> Xoay</span><span><kbd>{keyLabel(options.keys.rotate180)}</kbd> 180°</span><span><kbd>{keyLabel(options.keys.down)}</kbd> Xuống mềm{options.sdf==="infinity" ? " ∞" : ""}</span><span><kbd>{keyLabel(options.keys.drop)}</kbd> Chốt</span>{!online && <span><kbd>Esc</kbd> Tạm dừng</span>}</footer>;
}
