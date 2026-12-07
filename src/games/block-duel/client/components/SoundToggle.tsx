import {SpeakerHigh,SpeakerSlash} from "@phosphor-icons/react";
import styles from "../block-duel.module.css";

export default function SoundToggle({enabled,onToggle}:{enabled:boolean;onToggle:()=>void}) {
  return <button type="button" className={styles.soundToggle} aria-pressed={enabled} aria-label={enabled ? "Tắt âm thanh" : "Bật âm thanh"} onClick={event=>{onToggle();event.currentTarget.blur();}}>
    {enabled ? <SpeakerHigh size={18}/> : <SpeakerSlash size={18}/>} Âm thanh: {enabled ? "Bật" : "Tắt"}
  </button>;
}
