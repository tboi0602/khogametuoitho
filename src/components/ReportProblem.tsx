"use client";
import { useEffect, useRef, useState } from "react";
import { Monitor } from "@/core/diagnostics/monitor";
import { symptoms, type Report, type Symptom } from "@/core/diagnostics/report";
import styles from "./ReportProblem.module.css";

async function diagnosticId(match: string) {
  const input = new TextEncoder().encode("diagnostic/v1/"+match);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",input));
  return Array.from(hash.slice(0,12), b=>b.toString(16).padStart(2,"0")).join("");
}

async function submit(report:Report) {
  if (process.env.NODE_ENV === "development") throw Error("Use Worker preview for reports");
  const result = await fetch("/api/reports", {method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(report),signal:AbortSignal.timeout(6000)});
  if (result.status !== 202) throw Error("report rejected");
  return result.json();
}

export default function ReportProblem({game,mode,match,seat}:{
  game:string; mode:string; match:string; seat:number;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const monitor=useRef<Monitor|null>(null);
  const [preview,setPreview]=useState<Report|null>(null);
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const id=diagnosticId(match).catch(()=>null);
    const tracker=new Monitor(issue=>{
      const stats={...tracker.stats};
      void id.then(diagnosticId=>diagnosticId && submit({game,mode,seat,issue,auto:true,note:"",diagnosticId,stats})).catch(()=>{});
    });
    monitor.current=tracker;
    let frame=0;
    const reset=()=>tracker.reset();
    const update=(event:Event)=>{
      const detail=(event as CustomEvent).detail;
      if(detail==="reset") reset();
      else if(!document.hidden) tracker.sample(detail,performance.now());
    };
    const tick=(now:number)=>{
      if(!document.hidden && !dialog.current?.open) tracker.render(now);
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    window.addEventListener("kgt-fight-progress",update);
    document.addEventListener("visibilitychange",reset);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("kgt-fight-progress",update);
      document.removeEventListener("visibilitychange",reset);
    };
  },[game,mode,match,seat]);
  async function open(){
    const stats={...monitor.current?.stats};
    const id=await diagnosticId(match).catch(()=>null);
    setStatus(id ? "" : "Không tạo được mã chẩn đoán.");
    if(id) setPreview({game,mode,seat,stats,diagnosticId:id,issue:"other",note:"",auto:false});
    dialog.current?.showModal();
  }
  return <>
    <button className={styles.trigger} onClick={open} data-report-trigger>Báo lỗi</button>
    <dialog className={styles.box} ref={dialog} onClose={()=>monitor.current?.reset()}
      onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()}>
      <h2>Báo lỗi trận đấu</h2>
      {preview && <form onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);
        try {
          const result=await submit(preview);
          setStatus(result.duplicate ? "Lỗi này vừa được ghi nhận." : "Đã gửi báo cáo. Cảm ơn bạn!");
          setPreview(null);
        } catch {setStatus(process.env.NODE_ENV === "development" ? "Dùng bản Worker cục bộ để gửi thử." : "Chưa gửi được. Bạn có thể thử lại sau.");}
        finally {setBusy(false);}
      }}>
        <label>Vấn đề gặp phải<select value={preview.issue} onChange={e=>setPreview({...preview,issue:e.target.value as Symptom})}>
          {Object.entries(symptoms).map(([key,text])=><option key={key} value={key}>{text}</option>)}
        </select></label>
        <label>Mô tả ngắn<textarea maxLength={400} placeholder="Không nhập thông tin cá nhân hoặc mã phòng" value={preview.note} onChange={e=>setPreview({...preview,note:e.target.value})}/></label>
        <p>{game} · {mode} · P{seat+1} · {preview.diagnosticId}</p>
        <p>{Object.entries(preview.stats).map(([key,n])=>key+" "+Math.round(n)).join(" · ")}</p>
        <small>Nhóm phát triển giữ mô tả và số đo trong 14 ngày. Trận online vẫn tiếp tục.</small>
        <button className="button primary" disabled={busy}>Gửi báo cáo</button>
      </form>}
      <p role="status">{status}</p>
      <button className="button secondary" onClick={()=>dialog.current?.close()}>Đóng</button>
    </dialog>
  </>;
}
