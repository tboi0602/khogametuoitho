"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowsClockwise, Check, FilmReel, Microphone, PaperPlaneTilt, Play, Stop, UserMinus } from "@phosphor-icons/react";
import { allRecorded } from "../../logic/rules";
import type { DubAction, DubLine, DubView } from "../../logic/types";
import { fileUrl, loadAudio, uploadTake } from "../api/dub-api";
import { DubMixer } from "../media/dub-mixer";
import { openMic } from "../media/mic-recorder";
import { lineAt, Subtitle } from "../components/Subtitle";
import { clock, useClipTime } from "../components/use-clip-time";
import { recordLine, type Recorded } from "./take-session";
import game from "../game.module.css";
import styles from "./booth.module.css";

type Props = { view: DubView; playerId: string; host: boolean; online: readonly string[]; dispatch: (action: DubAction) => void };
type Draft = Recorded & { lineId: string };

/** Everyone records their dealt lines over the muted clip, can listen back and record again. */
export function RecordBooth({ view, playerId, host, online, dispatch }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, clipRef] = useClipTime(video);
  const mic = useRef<MediaStream | null>(null);
  const audio = useRef<{ context: AudioContext; mixer: DubMixer } | null>(null);
  const stop = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState<{ lineId: string; what: "record" | "send" | "listen" } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const mine = useMemo(() => view.lines.filter(l => view.assignment[l.id] === playerId), [view, playerId]);
  const [selected, setSelected] = useState<string | null>(null);
  const active = mine.find(l => l.id === selected) ?? mine.find(l => !view.takes[l.id]) ?? mine[0];
  useEffect(() => () => {
    stop.current?.abort();
    mic.current?.getTracks().forEach(t => t.stop());
    audio.current?.mixer.dispose();
    void audio.current?.context.close();
  }, []);

  const name = (id: string) => view.players.find(p => p.id === id)?.name ?? "Người đã rời";
  const roleOf = (line: DubLine) => view.roles.find(r => r.id === line.role)?.name ?? "";
  const ensureAudio = () => {
    if (!audio.current && video.current) {
      const context = new AudioContext();
      audio.current = { context, mixer: new DubMixer(video.current, context, context.destination) };
    }
    if (audio.current?.context.state === "suspended") void audio.current.context.resume();
    return audio.current;
  };

  const record = async (line: DubLine) => {
    if (!video.current) return;
    setError(""); setDraft(null); setSelected(line.id);
    ensureAudio();
    audio.current?.mixer.set([], []);
    try {
      mic.current ??= await openMic();
      stop.current = new AbortController();
      setBusy({ lineId: line.id, what: "record" });
      const take = await recordLine(video.current, mic.current, line, stop.current.signal);
      setDraft({ ...take, lineId: line.id });
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === "AbortError")) setError(failure instanceof Error ? failure.message : "Không thu được.");
    } finally { setBusy(null); stop.current = null; }
  };

  const listen = async (line: DubLine) => {
    const sound = ensureAudio();
    if (!sound) return;
    setError("");
    setBusy({ lineId: line.id, what: "listen" });
    try {
      const sent = view.takes[line.id];
      const local = draft?.lineId === line.id ? draft : null;
      const buffer = local ? await sound.context.decodeAudioData(await local.blob.arrayBuffer()) : sent ? await loadAudio(sound.context, sent.key) : null;
      if (!buffer) return;
      const offset = local?.offset ?? sent!.offset;
      sound.mixer.set([{ buffer, at: line.start + offset }], [{ start: line.start, end: line.end }]);
      const from = Math.max(0, line.start - 1);
      await sound.mixer.play(from);
      await new Promise<void>(resolve => {
        const watch = () => { if (!video.current || video.current.paused || video.current.currentTime >= line.end + 0.6) { video.current?.pause(); resolve(); } else requestAnimationFrame(watch); };
        watch();
      });
    } catch { setError("Không phát lại được câu này."); }
    finally { setBusy(null); }
  };

  const send = async () => {
    if (!draft || !view.video) return;
    const version = (view.takes[draft.lineId]?.version ?? 0) + 1;
    setBusy({ lineId: draft.lineId, what: "send" });
    try {
      const key = await uploadTake(view.video.key, draft.lineId, version, draft.blob);
      dispatch({ type: "take", lineId: draft.lineId, key, offset: draft.offset, duration: draft.duration });
      setDraft(null);
      setSelected(null);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa gửi được."); }
    finally { setBusy(null); }
  };

  const current = lineAt(view.lines, time);
  const countdown = busy?.what === "record" && active ? active.start - time : 0;
  const recording = busy?.what === "record" && active && time >= active.start - 0.01;
  const missing = [...new Set(Object.values(view.assignment))].filter(id => !online.includes(id) && id !== view.hostId && view.lines.some(l => view.assignment[l.id] === id && !view.takes[l.id]));
  const complete = allRecorded(view);
  const sentCount = mine.filter(l => view.takes[l.id]).length;

  return <div className={styles.booth}>
    <div className={styles.stageColumn}>
      <div className={game.stage} data-recording={recording || undefined}>
        <video ref={clipRef} src={view.video ? fileUrl(view.video.key) : undefined} playsInline preload="auto" />
        {countdown > 0.05 && <div className={styles.countdown} aria-live="assertive"><b>{Math.ceil(countdown)}</b><span>Chuẩn bị…</span></div>}
        {recording && <div className={styles.recDot}><i /> Đang thu</div>}
        <Subtitle line={current} speaker={current && roleOf(current)} />
      </div>
      {active ? <div className={styles.cue}>
        <header>
          <span className={styles.tag}>Câu của bạn · {roleOf(active)}</span>
          <time>{clock(active.start)} – {clock(active.end)}</time>
        </header>
        <p className={styles.cueText}>{active.vi || active.text}</p>
        {active.text && active.text !== active.vi && <p className={styles.cueOriginal}>{active.text}</p>}
        <div className={styles.actions}>
          {busy?.what === "record" && busy.lineId === active.id
            ? <button className={game.danger} onClick={() => stop.current?.abort()}><Stop size={18} weight="fill" /> Dừng</button>
            : <button className={game.primary} disabled={!!busy} onClick={() => void record(active)}>
              {view.takes[active.id] || draft?.lineId === active.id ? <><ArrowsClockwise size={18} weight="bold" /> Thu lại</> : <><Microphone size={18} weight="fill" /> Thu câu này</>}
            </button>}
          {(draft?.lineId === active.id || view.takes[active.id]) && <button className={game.ghost} disabled={!!busy} onClick={() => void listen(active)}><Play size={16} weight="fill" /> Nghe thử</button>}
          {draft?.lineId === active.id && <button className={game.primary} disabled={!!busy} onClick={() => void send()}><PaperPlaneTilt size={18} weight="fill" /> {busy?.what === "send" ? "Đang gửi…" : "Gửi câu này"}</button>}
        </div>
        <p className={game.hint}>Video chạy trước 2 giây có tiếng gốc, đến câu của bạn thì tắt tiếng để bạn nói.</p>
        {error && <p className={game.error} role="alert">{error}</p>}
      </div> : <div className={styles.cue}><p>Lần này bạn không có câu nào. Ngồi nghe cả nhóm thu nhé.</p></div>}
    </div>
    <div className={styles.lists}>
      {mine.length > 0 && <section>
        <h3>Câu của bạn <small>{sentCount}/{mine.length} đã gửi</small></h3>
        <ol className={styles.lines}>
          {mine.map(line => <li key={line.id}>
            <button aria-pressed={active?.id === line.id} onClick={() => { if (!busy) { setSelected(line.id); setDraft(d => d?.lineId === line.id ? d : null); } }}>
              <time>{clock(line.start)}</time><span>{line.vi || line.text}</span>
              {view.takes[line.id] ? <Check size={16} weight="bold" aria-label="Đã gửi" /> : draft?.lineId === line.id ? <em>Chưa gửi</em> : null}
            </button>
          </li>)}
        </ol>
      </section>}
      <section>
        <h3>Cả kịch bản</h3>
        <ol className={styles.script}>
          {view.lines.map(line => <li key={line.id} data-mine={view.assignment[line.id] === playerId || undefined}>
            <time>{clock(line.start)}</time><b>{roleOf(line)}</b><span>{name(view.assignment[line.id])}</span>
            {view.takes[line.id] ? <Check size={14} weight="bold" aria-label="Đã thu" /> : <i aria-label="Chưa thu" />}
          </li>)}
        </ol>
      </section>
      {host && <section className={styles.hostBox}>
        {missing.map(id => <button key={id} className={game.ghost} onClick={() => dispatch({ type: "drop", playerId: id })}><UserMinus size={16} /> Chia lại phần của {name(id)}</button>)}
        <button className={game.primary} disabled={!complete} onClick={() => dispatch({ type: "finish" })}><FilmReel size={18} weight="fill" /> Ghép video</button>
        {!complete && <p className={game.hint}>Ghép được khi mọi câu đã có người thu.</p>}
      </section>}
      {!host && complete && <p className={game.note}>Mọi câu đã thu xong, chờ chủ phòng ghép video.</p>}
    </div>
  </div>;
}
