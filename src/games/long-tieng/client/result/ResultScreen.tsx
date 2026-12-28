"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, DownloadSimple, FilmSlate, Microphone, Pause, Play } from "@phosphor-icons/react";
import type { DubAction, DubView } from "../../logic/types";
import { fileUrl } from "../api/dub-api";
import { DubMixer } from "../media/dub-mixer";
import { renderClip } from "../media/render-clip";
import { lineAt, Subtitle } from "../components/Subtitle";
import { clock, useClipTime } from "../components/use-clip-time";
import { useDubCues } from "./use-dub-cues";
import game from "../game.module.css";
import styles from "../booth/booth.module.css";

/** Everyone watches the merged clip together and can download it. */
export function ResultScreen({ view, host, dispatch }: { view: DubView; host: boolean; dispatch: (action: DubAction) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, clipRef] = useClipTime(video);
  const sound = useRef<{ context: AudioContext; mixer: DubMixer } | null>(null);
  const { cues, bed, loaded, total, error, ready, waiting, musicFailed } = useDubCues(view);
  const [playing, setPlaying] = useState(false);
  const [subtitles, setSubtitles] = useState(true);
  const [render, setRender] = useState<{ part: number } | null>(null);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [renderError, setRenderError] = useState("");
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const update = () => setPlaying(!element.paused);
    element.addEventListener("play", update); element.addEventListener("pause", update); element.addEventListener("ended", update);
    return () => { element.removeEventListener("play", update); element.removeEventListener("pause", update); element.removeEventListener("ended", update); };
  }, []);
  useEffect(() => { sound.current?.mixer.set({ cues, bed }); }, [cues, bed]);
  useEffect(() => () => {
    abort.current?.abort();
    sound.current?.mixer.dispose();
    void sound.current?.context.close();
  }, []);
  // Made on the first press: browsers only start sound after a tap, and an element feeds Web Audio once.
  const mixer = () => {
    if (!sound.current && video.current) {
      const context = new AudioContext();
      sound.current = { context, mixer: new DubMixer(video.current, context, context.destination) };
      sound.current.mixer.set({ cues, bed });
    }
    return sound.current?.mixer;
  };
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  const roleOf = (id: string) => view.roles.find(r => r.id === id)?.name;
  const toggle = () => {
    const element = video.current;
    const mix = mixer();
    if (!mix || !element || !ready) return;
    if (!element.paused) element.pause();
    else void mix.play(element.ended ? 0 : element.currentTime);
  };
  const seek = (to: number) => {
    const element = video.current;
    if (!element) return;
    const resume = !element.paused;
    element.pause();
    if (resume) void mixer()?.play(to); else element.currentTime = to;
  };
  const download = async () => {
    if (!view.video) return;
    video.current?.pause();
    setRenderError(""); setRender({ part: 0 });
    abort.current = new AbortController();
    try {
      const captions = subtitles ? view.lines.map(l => ({ start: l.start, end: l.end, text: l.vi || l.text, speaker: roleOf(l.role) })) : [];
      const blob = await renderClip(fileUrl(view.video.key), { mix: { cues, bed }, captions, signal: abort.current.signal, onProgress: part => setRender({ part }) });
      setFile({ url: URL.createObjectURL(blob), name: `long-tieng-luot-${view.round}.${blob.type.includes("mp4") ? "mp4" : "webm"}` });
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError")) setRenderError(failure instanceof Error ? failure.message : "Không ghép được video.");
    } finally { setRender(null); abort.current = null; }
  };

  const current = lineAt(view.lines, time);
  const speaker = current && view.players.find(p => p.id === view.takes[current.id]?.by)?.name;
  return <div className={styles.booth}>
    <div className={styles.stageColumn}>
      <div className={game.stage}>
        <video ref={clipRef} src={view.video ? fileUrl(view.video.key) : undefined} playsInline preload="auto" onClick={toggle} />
        {subtitles && <Subtitle line={current} speaker={current && `${roleOf(current.role)}${speaker ? " (" + speaker + ")" : ""}`} />}
        {!ready && <div className={styles.countdown}><span>{error || (waiting === "music" ? "Đang tải nhạc nền…" : `Đang tải giọng của cả nhóm ${loaded}/${total}`)}</span></div>}
      </div>
      <div className={styles.player}>
        <button className={game.primary} disabled={!ready} onClick={toggle} aria-label={playing ? "Dừng" : "Phát"}>{playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}</button>
        <input type="range" min={0} max={view.video?.duration ?? 0} step={0.1} value={time} aria-label="Vị trí trong clip" onChange={e => seek(Number(e.target.value))} />
        <output>{clock(time)} / {clock(view.video?.duration ?? 0)}</output>
      </div>
    </div>
    <div className={styles.lists}>
      <section className={styles.export}>
        <h3>Thành phẩm</h3>
        <label className={styles.check}><input type="checkbox" checked={subtitles} onChange={e => setSubtitles(e.target.checked)} /> Kèm vietsub trong video</label>
        {render ? <div className={styles.progress} role="status">
          <span>Đang ghép video {Math.round(render.part * 100)}%. Giữ trang này mở nhé.</span>
          <i style={{ width: `${Math.round(render.part * 100)}%` }} />
          <button className={game.ghost} onClick={() => abort.current?.abort()}>Huỷ</button>
        </div> : file ? <a className={game.primary} href={file.url} download={file.name}><DownloadSimple size={18} weight="bold" /> Lưu video về máy</a>
          : <button className={game.primary} disabled={!ready} onClick={() => void download()}><DownloadSimple size={18} weight="bold" /> Tải video về</button>}
        <p className={game.hint}>Máy bạn tự ghép video, mất khoảng bằng độ dài clip. Clip trên máy chủ tự xoá sau 24 giờ.</p>
        {musicFailed && <p className={game.note}>Máy bạn chưa tải được nhạc nền, nên đang phát và ghép chỉ với giọng cả nhóm.</p>}
        {renderError && <p className={game.error} role="alert">{renderError}</p>}
      </section>
      <section>
        <h3>Ai lồng câu nào</h3>
        <ol className={styles.script}>
          {view.lines.map(line => <li key={line.id}>
            <time>{clock(line.start)}</time><b>{roleOf(line.role)}</b>
            <span>{view.players.find(p => p.id === view.takes[line.id]?.by)?.name ?? "Người đã rời"}</span>
          </li>)}
        </ol>
      </section>
      {host && <section className={styles.hostBox}>
        <button className={game.ghost} onClick={() => dispatch({ type: "reopen" })}><Microphone size={16} /> Cho thu lại vài câu</button>
        <button className={game.ghost} onClick={() => dispatch({ type: "again" })}><ArrowCounterClockwise size={16} /> Chơi lại clip này, chia vai mới</button>
        <button className={game.primary} onClick={() => dispatch({ type: "newClip" })}><FilmSlate size={18} weight="fill" /> Đổi clip khác</button>
      </section>}
    </div>
  </div>;
}
