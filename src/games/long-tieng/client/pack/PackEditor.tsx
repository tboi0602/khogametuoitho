"use client";
import { useEffect, useRef, useState } from "react";
import { Shuffle } from "@phosphor-icons/react";
import { normalizePack, packProblems } from "../../logic/pack";
import type { DubAction, DubPack, DubView } from "../../logic/types";
import { fileUrl } from "../api/dub-api";
import { ClipUpload } from "./ClipUpload";
import { SavedClipPicker } from "./SavedClipPicker";
import { ScriptEditor } from "./ScriptEditor";
import game from "../game.module.css";

const packOf = (view: DubView): DubPack => ({ video: view.video, language: view.language, roles: view.roles, lines: view.lines });

/** The host's "pack" step: upload a clip or take a prepared one, then fix lines and roles. */
export function PackEditor({ view, dispatch }: { view: DubView; dispatch: (action: DubAction) => void }) {
  const [pack, setPack] = useState<DubPack>(() => packOf(view));
  const [note, setNote] = useState("");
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

  if (!pack.video) return <ClipUpload
    title="Chọn một đoạn video để cả nhóm lồng tiếng"
    note="Clip dưới 2 phút. Video lớn hơn 720p được thu nhỏ ngay trên máy bạn trước khi tải lên. File tự xoá sau 24 giờ."
    onReady={(made, message) => { setPack(made); setNote(message); }}
    onStep={step => {
      const now = performance.now();
      if (step && now - lastStatus.current < 900) return;
      lastStatus.current = now;
      dispatch({ type: "status", text: !step ? "" : step.part === undefined ? step.text : `${step.text} ${Math.round(step.part * 100)}%` });
    }}>
    <SavedClipPicker onPick={made => { setPack(made); setNote(""); }} />
  </ClipUpload>;

  const cleaned = normalizePack(pack);
  const problems = cleaned ? packProblems(cleaned, view.players.length) : ["Có câu chưa hợp lệ, bạn xem lại giờ của từng câu."];
  return <ScriptEditor pack={{ ...pack, video: pack.video }} videoSrc={fileUrl(pack.video.key)} onChange={setPack} note={note} footer={<>
    <button className={game.ghost} onClick={() => { setPack(p => ({ ...p, video: null, lines: [], language: null })); setNote(""); }}>Đổi video khác</button>
    <div>
      {problems.map(problem => <p key={problem} className={game.error}>{problem}</p>)}
      <button className={game.primary} disabled={problems.length > 0} onClick={() => {
        if (!cleaned) return;
        dispatch({ type: "pack", pack: cleaned });
        dispatch({ type: "start" });
      }}><Shuffle size={20} weight="bold" /> Chia vai ngẫu nhiên và bắt đầu</button>
    </div>
  </>} />;
}
