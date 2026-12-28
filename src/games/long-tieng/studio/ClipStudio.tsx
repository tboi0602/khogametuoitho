"use client";
import { useCallback, useEffect, useState } from "react";
import { FilmStrip, FloppyDisk, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useProfile } from "@/components/account/useProfile";
import { normalizePack, packProblems } from "../logic/pack";
import type { DubPack } from "../logic/types";
import { fileUrl } from "../client/api/dub-api";
import { clipVideoUrl, daysLeft, deleteClip, listClips, readClip, saveClip, updateClip, type ClipSummary } from "../client/api/clips-api";
import { clock } from "../client/components/use-clip-time";
import { ClipUpload } from "../client/pack/ClipUpload";
import { ScriptEditor } from "../client/pack/ScriptEditor";
import game from "../client/game.module.css";
import styles from "./studio.module.css";

/** Stands in for a saved clip's video name; the server keeps the real file. */
const SAVED_KEY = "dub/0000000000/000000000000000000000000/video.mp4";
type Editing = { id: string | null; title: string; pack: DubPack; videoSrc: string; note: string };

/** "Tạo video": prepare clips before any room, keep them in the account, pick one when hosting. */
export default function ClipStudio() {
  const profile = useProfile();
  const [clips, setClips] = useState<ClipSummary[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState("");

  const refresh = useCallback(async () => {
    const answer = await listClips();
    if (answer.ok) setClips(answer.data.clips); else { setClips([]); setError(answer.message); }
  }, []);
  useEffect(() => {
    if (!profile) return;
    let live = true;
    void listClips().then(answer => {
      if (!live) return;
      if (answer.ok) setClips(answer.data.clips); else { setClips([]); setError(answer.message); }
    });
    return () => { live = false; };
  }, [profile]);

  if (!profile) return <section className={styles.card}>
    <FilmStrip size={48} weight="duotone" />
    <h1>Tạo video trước khi chơi</h1>
    <p>Bạn chuẩn bị sẵn clip, lời thoại và vai ở đây, lúc mở phòng chỉ cần chọn lại. Clip được lưu trong tài khoản nên bạn cần đăng nhập.</p>
    <a className={game.primary} href="/account/">Đăng nhập</a>
  </section>;

  const open = async (clip: ClipSummary) => {
    setError("");
    const answer = await readClip(clip.id);
    if (!answer.ok) { setError(answer.message); return; }
    setEditing({ id: clip.id, title: answer.data.clip.title, pack: { ...answer.data.pack, video: { key: SAVED_KEY, ...answer.data.pack.video } }, videoSrc: clipVideoUrl(clip.id), note: "" });
  };
  const remove = async (clip: ClipSummary) => {
    if (confirm !== clip.id) { setConfirm(clip.id); return; }
    setConfirm("");
    const answer = await deleteClip(clip.id);
    if (!answer.ok) setError(answer.message);
    await refresh();
  };

  if (editing?.pack.video) {
    const cleaned = normalizePack(editing.pack);
    const problems = cleaned ? packProblems(cleaned, 1) : ["Có câu chưa hợp lệ, bạn xem lại giờ của từng câu."];
    const save = async () => {
      if (!cleaned) return;
      setSaving(true); setError("");
      const answer = editing.id ? await updateClip(editing.id, editing.title, cleaned) : await saveClip(editing.title, cleaned);
      setSaving(false);
      if (!answer.ok) { setError(answer.message); return; }
      setEditing(null);
      await refresh();
    };
    return <div className={styles.studio}>
      <ScriptEditor pack={{ ...editing.pack, video: editing.pack.video }} videoSrc={editing.videoSrc} note={editing.note}
        onChange={change => setEditing(e => e && { ...e, pack: change(e.pack) })}
        header={<label className={styles.title}><span>Tên clip</span>
          <input value={editing.title} maxLength={60} placeholder="Ví dụ: Cảnh tìm kho báu" onChange={e => setEditing(x => x && { ...x, title: e.target.value })} /></label>}
        footer={<>
          <button className={game.ghost} onClick={() => { setEditing(null); setError(""); }}>Quay lại danh sách</button>
          <div>
            {[...problems, ...(error ? [error] : [])].map(problem => <p key={problem} className={game.error}>{problem}</p>)}
            <button className={game.primary} disabled={problems.length > 0 || saving} onClick={() => void save()}>
              <FloppyDisk size={20} weight="bold" /> {saving ? "Đang lưu…" : editing.id ? "Lưu thay đổi" : "Lưu clip"}
            </button>
          </div>
        </>} />
    </div>;
  }

  if (uploading) return <div className={styles.studio}>
    <ClipUpload title="Tạo video mới để chơi sau"
      note="Clip dưới 2 phút. Lưu xong, clip nằm trong tài khoản của bạn. Clip tự xoá 2 ngày sau khi chơi, hoặc sau 30 ngày nếu chưa chơi lần nào."
      onReady={(pack, note) => { setUploading(false); setEditing({ id: null, title: "", pack, videoSrc: fileUrl(pack.video!.key), note }); }}>
      <button className={game.ghost} onClick={() => setUploading(false)}>Quay lại danh sách</button>
    </ClipUpload>
  </div>;

  return <section className={styles.list}>
    <header>
      <div>
        <h1>Video đã chuẩn bị {clips && clips.length > 0 && <small>{clips.length} clip</small>}</h1>
        <p>Chuẩn bị sẵn clip, lời thoại và vai. Khi tạo phòng Lồng Tiếng, chủ phòng chọn lại clip ở bước đầu. Clip tự xoá 2 ngày sau khi chơi, hoặc sau 30 ngày nếu chưa chơi lần nào.</p>
      </div>
      <button className={game.primary} onClick={() => { setError(""); setUploading(true); }}><Plus size={18} weight="bold" /> Tạo video mới</button>
    </header>
    {error && <p className={game.error} role="alert">{error}</p>}
    {clips === null ? <p className={styles.empty}>Đang tải…</p>
      : !clips.length ? <p className={styles.empty}>Chưa có clip nào. Bấm “Tạo video mới” để bắt đầu.</p>
      : <ul>
        {clips.map(clip => <li key={clip.id}>
          <FilmStrip size={34} weight="duotone" />
          <div>
            <b>{clip.title}</b>
            <small>{clock(clip.duration)} · {clip.lines} câu · {clip.roles} vai · {clip.played ? "đã chơi, " : ""}còn {daysLeft(clip.expiresAt)} ngày</small>
          </div>
          <button className={game.ghost} onClick={() => void open(clip)}><PencilSimple size={16} /> Sửa</button>
          <button className={confirm === clip.id ? game.danger : game.ghost} onClick={() => void remove(clip)}><Trash size={16} /> {confirm === clip.id ? "Bấm lần nữa để xoá" : "Xoá"}</button>
        </li>)}
      </ul>}
  </section>;
}
