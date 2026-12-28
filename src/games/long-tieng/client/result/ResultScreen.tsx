"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, ArrowsIn, ArrowsOut, DownloadSimple, FilmSlate, Microphone, Pause, Play, SpeakerHigh } from "@phosphor-icons/react";
import type { DubAction, DubView } from "../../logic/types";
import { fileUrl } from "../api/dub-api";
import { DubMixer } from "../media/dub-mixer";
import { renderClip } from "../media/render-clip";
import { linesAt, Subtitle } from "../components/Subtitle";
import { clock, useClipTime } from "../components/use-clip-time";
import { useDubCues } from "./use-dub-cues";
import game from "../game.module.css";
import styles from "../booth/booth.module.css";

/** How far a guest's clip may drift from the host's before it jumps back in step. */
const DRIFT = 0.35;
/** While playing, the host re-sends where it is this often, so guests stay in step. */
const RESYNC_MS = 3000;

/**
 * Everyone watches the merged clip together and can download it. The host plays, pauses,
 * seeks and enlarges it; every other device follows (`view.show`).
 */
export function ResultScreen({ view, host, dispatch }: { view: DubView; host: boolean; dispatch: (action: DubAction) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, clipRef] = useClipTime(video);
  const sound = useRef<{ context: AudioContext; mixer: DubMixer } | null>(null);
  const { cues, hushes, bed, loaded, total, error, ready, waiting, musicFailed } = useDubCues(view);
  const [playing, setPlaying] = useState(false);
  const [subtitles, setSubtitles] = useState(true);
  const [render, setRender] = useState<{ part: number } | null>(null);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [renderError, setRenderError] = useState("");
  const [big, setBig] = useState(false);
  /** A guest whose browser would not start sound by itself taps once to join in. */
  const [needsTap, setNeedsTap] = useState(false);
  /** The host's last size, so a guest who shrinks the clip again is not overruled every resync. */
  const shownBig = useRef(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const update = () => setPlaying(!element.paused);
    element.addEventListener("play", update); element.addEventListener("pause", update); element.addEventListener("ended", update);
    return () => { element.removeEventListener("play", update); element.removeEventListener("pause", update); element.removeEventListener("ended", update); };
  }, []);
  // `hushes` is rebuilt every render; its content follows `cues`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { sound.current?.mixer.set({ cues, hushes, bed }); }, [cues, bed]);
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
      sound.current.mixer.set({ cues, hushes, bed });
    }
    return sound.current?.mixer;
  };
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  const roleOf = (id: string) => view.roles.find(r => r.id === id)?.name;
  const show = (playing: boolean, at: number, large = big) => { if (host) dispatch({ type: "show", playing, at, big: large }); };
  const toggle = () => {
    const element = video.current;
    const mix = mixer();
    if (!host || !mix || !element || !ready) return;
    if (!element.paused) { element.pause(); show(false, element.currentTime); return; }
    const from = element.ended ? 0 : element.currentTime;
    void mix.play(from);
    show(true, from);
  };
  const seek = (to: number) => {
    const element = video.current;
    if (!host || !element) return;
    const resume = !element.paused;
    element.pause();
    if (resume) void mixer()?.play(to); else element.currentTime = to;
    show(resume, to);
  };
  const enlarge = (large: boolean) => { setBig(large); show(!!video.current && !video.current.paused, video.current?.currentTime ?? 0, large); };

  // The host keeps everyone in step while the clip plays, and tells them when it ends.
  useEffect(() => {
    const element = video.current;
    if (!host || !element || !playing) return;
    const timer = setInterval(() => dispatch({ type: "show", playing: true, at: element.currentTime, big }), RESYNC_MS);
    const ended = () => dispatch({ type: "show", playing: false, at: element.duration || 0, big });
    element.addEventListener("ended", ended);
    return () => { clearInterval(timer); element.removeEventListener("ended", ended); };
  }, [host, playing, big, dispatch]);

  // Guests follow the host: play, pause, seek and size.
  const follow = useCallback(async () => {
    const element = video.current;
    if (host || !element || !ready) return;
    const target = view.show;
    if (target.big !== shownBig.current) { shownBig.current = target.big; setBig(target.big); }
    const mix = mixer();
    if (!mix) return;
    if (!target.playing) {
      element.pause();
      if (Math.abs(element.currentTime - target.at) > 0.05) element.currentTime = target.at;
      return;
    }
    if (!element.paused && Math.abs(element.currentTime - target.at) < DRIFT) return;
    try {
      await mix.play(target.at);
      setNeedsTap(sound.current?.context.state !== "running");
    } catch { setNeedsTap(true); }
    // `mixer` reads the latest cues itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, ready, view.show]);
  useEffect(() => { void follow(); }, [follow]);
  // Esc shrinks the enlarged clip again.
  useEffect(() => {
    if (!big) return;
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { if (host) enlarge(false); else setBig(false); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // `enlarge` only reads current values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [big, host]);
  const join = async () => { await sound.current?.context.resume(); setNeedsTap(false); await follow(); };
  const download = async () => {
    if (!view.video) return;
    video.current?.pause();
    setRenderError(""); setRender({ part: 0 });
    abort.current = new AbortController();
    try {
      const captions = subtitles ? view.lines.map(l => ({ start: l.start, end: l.end, text: l.vi || l.text, speaker: roleOf(l.role) })) : [];
      const blob = await renderClip(fileUrl(view.video.key), { mix: { cues, hushes, bed }, captions, signal: abort.current.signal, onProgress: part => setRender({ part }) });
      setFile({ url: URL.createObjectURL(blob), name: `long-tieng-luot-${view.round}.${blob.type.includes("mp4") ? "mp4" : "webm"}` });
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError")) setRenderError(failure instanceof Error ? failure.message : "Không ghép được video.");
    } finally { setRender(null); abort.current = null; }
  };

  const speakerOf = (line: DubView["lines"][number]) => {
    const name = view.players.find(p => p.id === view.takes[line.id]?.by)?.name;
    return `${roleOf(line.role)}${name ? " (" + name + ")" : ""}`;
  };
  const current = linesAt(view.lines, time).map(line => ({ line, speaker: speakerOf(line) }));
  return <div className={styles.booth}>
    <div className={styles.stageColumn} data-big={big || undefined}>
      <div className={game.stage}>
        <video ref={clipRef} src={view.video ? fileUrl(view.video.key) : undefined} playsInline preload="auto" onClick={toggle} />
        {needsTap && <button className={`${game.primary} ${styles.join}`} onClick={() => void join()}><SpeakerHigh size={18} weight="fill" /> Bấm để nghe cùng</button>}
        {subtitles && <Subtitle items={current} />}
        {!ready && <div className={styles.countdown}><span>{error || (waiting === "music" ? "Đang tải nhạc nền…" : `Đang tải giọng của cả nhóm ${loaded}/${total}`)}</span></div>}
      </div>
      <div className={styles.player}>
        {host && <button className={game.primary} disabled={!ready} onClick={toggle} aria-label={playing ? "Dừng" : "Phát"}>{playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}</button>}
        <input type="range" min={0} max={view.video?.duration ?? 0} step={0.1} value={time} aria-label="Vị trí trong clip" disabled={!host} onChange={e => seek(Number(e.target.value))} />
        <output>{clock(time)} / {clock(view.video?.duration ?? 0)}</output>
        <button className={game.ghost} onClick={() => host ? enlarge(!big) : setBig(!big)} aria-label={big ? "Thu nhỏ" : "Phóng to"} title={big ? "Thu nhỏ" : "Phóng to"}>
          {big ? <ArrowsIn size={18} weight="bold" /> : <ArrowsOut size={18} weight="bold" />}
        </button>
      </div>
      {!host && <p className={game.hint}>Chủ phòng điều khiển phát, cả nhóm xem cùng lúc.</p>}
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
