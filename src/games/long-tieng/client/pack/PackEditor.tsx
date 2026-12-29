"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DownloadSimple, Shuffle, UsersThree } from "@phosphor-icons/react";
import { normalizePack, packProblems, speakingRoles } from "../../logic/pack";
import { livePicks } from "../../logic/rules";
import type { DubAction, DubPack, DubShelf, DubView } from "../../logic/types";
import { STUDIO_PATH } from "../../paths";
import { fileUrl, uploadMusic } from "../api/dub-api";
import { clipFileName, packClipFile, saveFile } from "./clip-file";
import { MusicBox } from "./MusicBox";
import { ClipUpload } from "./ClipUpload";
import { SavedClipPicker } from "./SavedClipPicker";
import { ScriptEditor } from "./ScriptEditor";
import game from "../game.module.css";
import styles from "./pack.module.css";

const packOf = (view: DubView): DubPack => ({ video: view.video, language: view.language, roles: view.roles, lines: view.lines });

/** The host's "pack" step: upload a clip or take a prepared one, then fix lines and roles. */
export function PackEditor({ view, dispatch }: { view: DubView; dispatch: (action: DubAction) => void }) {
  const [pack, setPack] = useState<DubPack>(() => packOf(view));
  const [note, setNote] = useState("");
  const [title, setTitle] = useState("");
  const [packing, setPacking] = useState(false);
  const lastStatus = useRef(0);
  const round = useRef(view.round);
  useEffect(() => {
    if (round.current === view.round) return;
    round.current = view.round;
    setPack(packOf(view));
  }, [view]);
  // Guests follow the script as the host edits it.
  useEffect(() => {
    const timer = setTimeout(() => { const clean = normalizePack(pack); if (clean) dispatch({ type: "pack", pack: clean }); }, 400);
    return () => clearTimeout(timer);
  }, [pack, dispatch]);

  const share = useCallback((shelf: DubShelf) => dispatch({ type: "shelf", shelf }), [dispatch]);

  if (!pack.video) return <ClipUpload
    title="Chọn clip để cả nhóm lồng tiếng"
    note="Bấm một clip đã chuẩn bị, hoặc tải video dưới 2 phút từ máy. File tải lên tự xoá sau 24 giờ."
    aside={<a className={styles.studioLink} href={STUDIO_PATH} target="_blank" rel="noreferrer">Quản lý clip</a>}
    onReady={(made, message, named) => { setPack(made); setNote(message); setTitle(named ?? ""); }}
    onStep={step => {
      const now = performance.now();
      if (step && now - lastStatus.current < 900) return;
      lastStatus.current = now;
      dispatch({ type: "status", text: !step ? "" : step.part === undefined ? step.text : `${step.text} ${Math.round(step.part * 100)}%` });
    }}>
    <SavedClipPicker onPick={made => { setPack(made); setNote(""); }} onShelf={share} />
  </ClipUpload>;

  const cleaned = normalizePack(pack);
  const picks = livePicks({ ...view, roles: pack.roles, lines: pack.lines });
  const byHand = Object.keys(picks).length > 0;
  // Roles given by hand may leave someone out on purpose; random dealing gives everyone a part.
  const problems = cleaned ? packProblems(cleaned, byHand ? 1 : view.players.length) : ["Có câu chưa hợp lệ, bạn xem lại giờ của từng câu."];
  const speaking = speakingRoles(pack);
  const allPicked = speaking.length > 0 && speaking.every(role => picks[role.id]);
  const idle = allPicked ? view.players.filter(p => !Object.values(picks).includes(p.id)) : [];
  const noMic = view.players.filter(p => view.ready?.[p.id] === false);
  const setPick = (roleId: string, player: string) => {
    const next = { ...view.picks };
    if (player) next[roleId] = player; else delete next[roleId];
    dispatch({ type: "picks", picks: next });
  };
  const video = pack.video;
  const download = async () => {
    if (!cleaned?.video) return;
    setPacking(true);
    try { saveFile(await packClipFile(title, { ...cleaned, video: cleaned.video }, fileUrl(video.key), video.music ? fileUrl(video.music) : null), clipFileName(title)); }
    catch (failure) { setNote(failure instanceof Error ? failure.message : "Chưa đóng gói được clip."); }
    finally { setPacking(false); }
  };
  return <ScriptEditor pack={{ ...pack, video }} videoSrc={fileUrl(video.key)} onChange={setPack} note={note}
    rolesNote="Đặt vai cho từng câu. Chọn người lồng cho từng vai, hoặc để Ngẫu nhiên cho máy chia."
    roleAside={roleId => <select className={styles.who} aria-label="Ai lồng vai này" value={view.picks[roleId] ?? ""}
      data-picked={view.picks[roleId] ? true : undefined} onChange={event => setPick(roleId, event.target.value)}>
      <option value="">Ngẫu nhiên</option>
      {view.players.map(player => <option key={player.id} value={player.id}>{player.name}</option>)}
    </select>}
    rolesFooter={byHand && <button className={game.ghost} onClick={() => dispatch({ type: "picks", picks: {} })}><Shuffle size={16} weight="bold" /> Để máy chia hết</button>}
    music={<MusicBox src={video.music ? fileUrl(video.music) : null}
      onUpload={async mp3 => { const music = await uploadMusic(video.key, mp3); setPack(p => p.video ? { ...p, video: { ...p.video, music } } : p); }}
      onRemove={() => setPack(p => p.video ? { ...p, video: { ...p.video, music: undefined } } : p)} />}
    footer={<>
    <div className={styles.footerActions}>
      <button className={game.ghost} onClick={() => { setPack(p => ({ ...p, video: null, lines: [], language: null })); setNote(""); setTitle(""); }}>Đổi video khác</button>
      <button className={game.ghost} disabled={!cleaned || packing} onClick={() => void download()}><DownloadSimple size={16} weight="bold" /> {packing ? "Đang đóng gói…" : "Lưu gói về máy"}</button>
    </div>
    <div>
      {problems.map(problem => <p key={problem} className={game.error}>{problem}</p>)}
      {noMic.length > 0 && <p className={game.note}>{noMic.map(p => p.name).join(", ")} chưa cho phép micro nên chưa thu giọng được.</p>}
      {idle.length > 0 && <p className={game.note}>{idle.map(p => p.name).join(", ")} chưa có vai, lượt này chỉ xem.</p>}
      <button className={game.primary} disabled={problems.length > 0} onClick={() => {
        if (!cleaned) return;
        dispatch({ type: "pack", pack: cleaned });
        dispatch({ type: "start" });
      }}>{byHand
        ? <><UsersThree size={20} weight="bold" /> {allPicked ? "Chia vai như đã chọn và bắt đầu" : "Chia vai (phần còn lại ngẫu nhiên) và bắt đầu"}</>
        : <><Shuffle size={20} weight="bold" /> Chia vai ngẫu nhiên và bắt đầu</>}</button>
    </div>
  </>} />;
}
