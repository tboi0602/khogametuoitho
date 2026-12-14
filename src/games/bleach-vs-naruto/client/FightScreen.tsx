import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowsIn, ArrowsOut, GearSix } from "@phosphor-icons/react";
import styles from "./FightScreen.module.css";

const storageKey = "bvn-audio-v1";
const channels = { effects: "Âm thanh game", music: "Nhạc nền" };
type Mix = Record<keyof typeof channels, number>;

function readMix(): Mix {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if ([saved?.effects, saved?.music].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) return saved;
  } catch { /* Storage may be unavailable in private mode. */ }
  return { effects: 100, music: 100 };
}

type Props = {
  frame: RefObject<HTMLIFrameElement | null>;
  src: string;
  onExit: () => void;
  summary: string;
  hint: string;
  disconnected: string;
};

export default function FightScreen({ frame, src, onExit, summary, hint, disconnected }: Props) {
  const screen = useRef<HTMLElement>(null);
  const [mix, setMix] = useState(readMix);
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const fullscreen = full || expanded;
  function sendMix(next: Mix) {
    frame.current?.contentWindow?.postMessage({ type: "fight-audio", effects: next.effects, music: next.music }, location.origin);
  }
  function focusGame() {
    frame.current?.focus();
    frame.current?.contentWindow?.postMessage({ type: "fight-focus" }, location.origin);
  }
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === screen.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  async function toggleFullscreen() {
    setOpen(false);
    if (expanded) setExpanded(false);
    else if (document.fullscreenElement) await document.exitFullscreen();
    else {
      try { await screen.current!.requestFullscreen(); }
      catch { setExpanded(true); }
    }
    focusGame();
  }
  function changeMix(next: Mix) {
    setMix(next);
    sendMix(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep session values. */ }
  }
  return <main ref={screen} className={styles.screen} data-full={fullscreen}>
    <div className={styles.bar}>
      {!fullscreen && <button className="button secondary" onClick={onExit}>Rời trận</button>}
      {!fullscreen && <strong className={styles.summary}>{summary}</strong>}
      <button className="button secondary" aria-expanded={open} aria-label="Cài đặt âm thanh"
        onClick={() => { setOpen(!open); if (open) focusGame(); }}>
        <GearSix size={21} weight="bold" />{!fullscreen && "Cài đặt"}
      </button>
      <button className="button secondary" aria-label={fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
        onClick={toggleFullscreen}>
        {fullscreen ? <ArrowsIn size={21} weight="bold" /> : <><ArrowsOut size={21} weight="bold" />Toàn màn hình</>}
      </button>
      {open && <section className={styles.panel} aria-label="Âm lượng">
        {(Object.keys(channels) as (keyof Mix)[]).map(key => <label key={key}>
          <span>{channels[key]} <b>{mix[key]}%</b></span>
          <input type="range" aria-label={channels[key]} min="0" max="100" value={mix[key]}
            onChange={e => changeMix({ ...mix, [key]: Number(e.target.value) })} />
        </label>)}
        <button className="button" onClick={() => { setOpen(false); focusGame(); }}>Xong</button>
      </section>}
    </div>
    {disconnected ? <div className={styles.disconnected} role="alert">
      <strong>{disconnected}</strong>
      <button className="button secondary" onClick={onExit}>Rời trận</button>
    </div> : !fullscreen && <p>{hint}</p>}
    <iframe key="fight" ref={frame} className={styles.game} title="Naruto vs One Piece" src={src}
      allow="autoplay" onLoad={() => sendMix(mix)} />
  </main>;
}
