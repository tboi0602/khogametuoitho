"use client";
import { usePolicy } from "@/core/release/client";
import { canPlay, localKey } from "@/core/release/policy";
import { useEffect, useRef, useState } from "react";
import { CaretDown } from "@phosphor-icons/react";
import type { GameOptionsProps } from "@/core/game/client";
import { DEFAULT_OPTIONS, INPUT_LABELS, keyLabel, OPTIONS_STORAGE, parseOptions, type InputAction, type Options } from "./options";
import styles from "./block-duel.module.css";
import { DRILLS } from "../logic/drills";
import type { Drill } from "../logic/types";
function FancySelect({ value, options, onChange }: { value: string; options: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { const close = (event: MouseEvent) => { if (root.current && !root.current.contains(event.target as Node)) setOpen(false); }; document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close); }, []);
  const selected = options.find((option) => option.value === value) ?? options[0];
  return <div className={styles.selectWrap} ref={root}><button type="button" className={styles.selectTrigger} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>{selected?.label}<CaretDown size={16} weight="bold"/></button>{open && <div className={styles.selectMenu} role="listbox">{options.map((option) => <button type="button" role="option" aria-selected={option.value === value} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}>{option.label}</button>)}</div>}</div>;
}
export default function ControlOptions({value,onChange:commit,online}: GameOptionsProps<Options>) {
  const policy = usePolicy();
  const [binding,setBinding] = useState<InputAction | null>(null);
  const [error,setError] = useState("");
  useEffect(()=>{
    try {const saved=parseOptions(JSON.parse(localStorage.getItem(OPTIONS_STORAGE)??"null"));if(saved) commit(saved);}catch{}
  },[commit]);
  const onChange=(next:Options)=>{commit(next);try{localStorage.setItem(OPTIONS_STORAGE,JSON.stringify(next));}catch{}};
  return <div className={styles.options}>
    {!online && <fieldset><legend>Chế độ chơi đơn</legend><div className={styles.modes}>
      {(["practice","sprint"] as const).map(mode => <button type="button" key={mode} disabled={!canPlay(policy, "block-duel", localKey(1, {mode}))} aria-pressed={value.mode===mode} onClick={() => onChange({...value,mode})}><strong>{mode === "practice" ? "Luyện tập" : "Sprint 40 hàng"}</strong><span>{mode === "practice" ? "Không giới hạn thời gian" : "Xóa 40 hàng nhanh nhất có thể"}</span></button>)}
    </div></fieldset>}
    {online && <p className={styles.handlingNote}>Phòng 2–10 người, chạm 3 ván thắng. Người sống cuối thắng ván; rác tự động chia mục tiêu. Mỗi người giữ cài đặt phím riêng.</p>}
    {!online && value.mode === "practice" && <label className={styles.range}>Bài luyện xoay khối
      <FancySelect value={value.drill} options={Object.entries(DRILLS).map(([id,drill])=>({value:id,label:drill.label}))} onChange={(next)=>onChange({...value,drill:next as Drill})}/>
    </label>}
    <p className={styles.handlingNote}>↓ xuống mềm: khối chạm đáy vẫn xoay được. Space thả chốt: khóa khối ngay.</p>
    <details><summary>Phím & tốc độ điều khiển</summary>
      <p>Chọn một phím rồi nhấn phím mới. Esc để hủy; Enter và Esc dành cho bắt đầu / tạm dừng.</p>
      <div className={styles.bindings}>{(Object.keys(INPUT_LABELS) as InputAction[]).map(action => <label key={action}><span>{INPUT_LABELS[action]}</span><button type="button" aria-label={`Đổi phím ${INPUT_LABELS[action]}`} onBlur={() => setBinding(null)} onClick={() => {setBinding(action);setError("");}} onKeyDown={event => {
        if(binding!==action) return;
        event.preventDefault(); event.stopPropagation();
        if(event.code==="Escape") {setBinding(null);return;}
        if(["Enter","Tab","MetaLeft","MetaRight","ControlLeft","ControlRight","AltLeft","AltRight"].includes(event.code)) {setError("Phím này dành cho hệ thống. Hãy chọn phím khác.");return;}
        if(Object.entries(value.keys).some(([other,key]) => other!==action && key===event.code)) {setError("Phím đã được dùng cho thao tác khác.");return;}
        onChange({...value,keys:{...value.keys,[action]:event.code}});setBinding(null);setError("");
      }}>{binding===action ? "Nhấn phím…" : keyLabel(value.keys[action])}</button></label>)}</div>
      {error && <p role="alert">{error}</p>}
      <label className={styles.range}>Độ trễ giữ phím (DAS): {value.das} ms<input type="range" min="0" max="250" step="10" value={value.das} onChange={e=>onChange({...value,das:Number(e.target.value)})}/></label>
      <label className={styles.range}>Nhịp di chuyển (ARR): {value.arr===0 ? "0 ms · trượt tới tường" : `${value.arr} ms`}<input type="range" min="0" max="80" step="5" value={value.arr} onChange={e=>onChange({...value,arr:Number(e.target.value)})}/></label>
      <label className={styles.range}>Tốc độ xuống mềm (SDF)
        <FancySelect value={String(value.sdf)} options={[{value:"5",label:"5×"},{value:"10",label:"10×"},{value:"20",label:"20×"},{value:"40",label:"40×"},{value:"60",label:"60×"},{value:"infinity",label:"∞ · xuống ngay, chưa khóa khối"}]} onChange={(next)=>onChange({...value,sdf:next==="infinity" ? "infinity" : Number(next)})}/>
      </label>
      <button type="button" className="text-button" onClick={()=>{onChange({...DEFAULT_OPTIONS,mode:value.mode});setBinding(null);setError("");}}>Khôi phục phím mặc định</button>
    </details>
  </div>;
}
