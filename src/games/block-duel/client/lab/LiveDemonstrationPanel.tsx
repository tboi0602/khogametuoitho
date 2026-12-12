"use client";
import {useEffect,useRef,useState} from "react";
import {Demonstration,type DemonstratedTurn} from "../../research/demonstration";
import {validSeed,splitForSeed,type LabSample} from "../../research/lab-data";
import {bindControls} from "../controls";
import {DEFAULT_OPTIONS,type InputAction} from "../options";
import LabBoard from "./LabBoard";
import LabPieceQueue from "./LabPieceQueue";
import styles from "./lab.module.css";

export default function LiveDemonstrationPanel({enabled,available,onSample,onNotice}:{enabled:boolean;available:number;onSample:(sample:LabSample)=>void;onNotice:(text:string)=>void}) {
  const session=useRef(new Demonstration(201)),root=useRef<HTMLDivElement>(null),running=useRef(false);
  const [view,setView]=useState(()=>new Demonstration(201).state),[isRunning,setRunning]=useState(false),[seedInput,setSeedInput]=useState("201"),[cursor,setCursor]=useState(0),[excluded,setExcluded]=useState<Set<number>>(()=>new Set()),[saved,setSaved]=useState<Set<number>>(()=>new Set());
  const [turns,setTurns]=useState<DemonstratedTurn[]>([]);
  const controls=useRef<ReturnType<typeof bindControls>|null>(null);
  const sync=()=>{setView(structuredClone(session.current.state));setCursor(session.current.turns.length);setTurns([...session.current.turns]);setRunning(running.current);};
  useEffect(()=>{
    if(!enabled) {running.current=false;return;}
    const focused=()=>!!root.current?.contains(document.activeElement);
    const input=bindControls(DEFAULT_OPTIONS,action=>{
      if(action==="pause") {running.current=false;sync();return;}
      if(!focused()) return;
      if(action==="start") {running.current=session.current.state.status==="playing"&&session.current.turns.length<500;sync();return;}
      if(running.current) {session.current.action(action);if(session.current.state.status!=="playing") running.current=false;sync();}
    },()=>running.current&&focused(),()=>35);
    controls.current=input;let frame=0,previous=performance.now(),paint=0;
    const update=(now:number)=>{
      const dt=Math.min((now-previous)/1000,.05);previous=now;
      if(running.current) {
        input.update(now);session.current.tick(dt);
        if(session.current.state.status!=="playing"||session.current.turns.length>=500) running.current=false;
        if(now-paint>45||!running.current) {sync();paint=now;}
      }
      if(!running.current) setRunning(false);
      frame=requestAnimationFrame(update);
    };
    frame=requestAnimationFrame(update);
    return ()=>{cancelAnimationFrame(frame);input.dispose();controls.current=null;running.current=false;};
  },[enabled]);
  const selected=cursor>0 ? turns[cursor-1] : null;
  const shown=!isRunning&&turns.length ? selected?.after??turns[0].before : view;
  const pending=turns.filter((turn,i)=>turn.sample&&!excluded.has(i)&&!saved.has(i)).length;
  const pause=()=>{running.current=false;controls.current?.clear();sync();};
  const press=(action:InputAction)=>{if(!enabled||!running.current) return;root.current?.focus();controls.current?.press(action,`demo:${action}`);};
  return <section className={styles.demonstration} aria-labelledby="demo-heading">
    <div className={styles.sectionIntro}><h2 id="demo-heading">Bạn chơi mẫu. AI học cả hold.</h2><p>Chơi bằng phím như Block Duel. Mỗi khối chốt là một quyết định, gồm cả việc giữ hoặc đổi khối. Dừng để xem lại, bỏ nước bấm nhầm rồi nhận mẫu vào dữ liệu.</p></div>
    <div className={styles.sessionBar}><label>Seed chơi mẫu<input type="number" min={0} max={2147483647} value={seedInput} disabled={isRunning} onChange={e=>setSeedInput(e.target.value)}/></label><button disabled={!enabled||isRunning||pending>0} onClick={()=>{
      const seed=Number(seedInput);if(!seedInput.trim()||!validSeed(seed)) {onNotice("Seed chơi mẫu không hợp lệ.");return;}
      session.current=new Demonstration(seed);setExcluded(new Set());setSaved(new Set());sync();onNotice("Đã mở ván mới. Bấm Chơi & ghi để bắt đầu.");
    }}>Mở ván chơi mẫu</button><span>Seed {view.settings.seed} · {splitForSeed(view.settings.seed)==="train" ? "Train" : "Validation"} · tối đa 500 khối/ván</span></div>
    <div className={styles.demoFocus} ref={root} tabIndex={0} role="group" aria-label="Bàn chơi mẫu trực tiếp" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null)) pause();}}>
      <div className={styles.playLayout}>
        <LabBoard state={shown} label={`Chơi mẫu · khối ${shown.pieces} · ${shown.lines} hàng`}/>
        <div className={styles.playControls}>
          <LabPieceQueue state={shown}/>
          <p role="status">{isRunning&&enabled ? "Đang chơi & ghi" : view.status==="lost" ? "Đã top-out" : "Đã dừng"} · {turns.length} nước · {pending} mẫu chưa nhận</p>
          <div className={styles.actions}><button className="button primary" disabled={!enabled||view.status!=="playing"||turns.length>=500} onClick={()=>{if(running.current) pause();else {running.current=true;setRunning(true);setCursor(turns.length);root.current?.focus();}}}>{isRunning ? "Tạm dừng ghi" : "Chơi & ghi"}</button><button disabled={isRunning||!turns.length||saved.has(turns.length-1)} onClick={()=>{session.current.undo();setExcluded(previous=>new Set([...previous].filter(i=>i<session.current.turns.length)));sync();}}>Đi lại nước cuối</button></div>
          <p className={styles.scopeNote}>← → di chuyển · ↑ xoay phải · Z xoay trái · A xoay 180° · ↓ hạ nhanh · Space chốt · C hold · Esc dừng. Bấm vào bàn để nhận phím. Rời bàn hoặc đổi bước sẽ dừng ghi.</p>
          <div className={styles.demoButtons}>{([['left','Trái'],['right','Phải'],['ccw','Xoay trái'],['cw','Xoay phải'],['down','Hạ nhanh'],['hold','Hold · C'],['drop','Chốt']] as [InputAction,string][]).map(([action,label])=><button key={action} disabled={!isRunning||!enabled} onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);press(action);}} onPointerUp={()=>controls.current?.release(`demo:${action}`)} onPointerCancel={()=>controls.current?.release(`demo:${action}`)}>{label}</button>)}</div>
          <label>Xem nước mẫu {cursor}/{turns.length}<input type="range" min={0} max={turns.length} value={cursor} disabled={isRunning||!turns.length} onChange={e=>setCursor(Number(e.target.value))}/></label>
          {selected&&<p>{selected.usedHold ? "Có dùng hold. " : "Không hold. "}{!selected.sample ? "Không khớp nước model thực hiện được: không nhận vào train." : saved.has(cursor-1) ? "Đã nhận mẫu vào dữ liệu." : excluded.has(cursor-1) ? "Đang bỏ qua nước này." : "Sẵn sàng nhận mẫu."}</p>}
          <button disabled={isRunning||!selected?.sample||saved.has(cursor-1)} onClick={()=>setExcluded(previous=>{const next=new Set(previous);if(next.has(cursor-1)) next.delete(cursor-1);else next.add(cursor-1);return next;})}>{excluded.has(cursor-1) ? "Giữ lại nước đang xem" : "Bỏ qua nước đang xem"}</button>
          <div className={styles.actions}><button disabled={!enabled||isRunning||!pending||pending>available} onClick={()=>{
            const accepted=new Set(saved);let count=0;
            try{for(const [i,turn] of turns.entries()) if(turn.sample&&!excluded.has(i)&&!accepted.has(i)) {onSample(turn.sample);accepted.add(i);count++;}}
            catch(error){onNotice(error instanceof Error ? error.message : "Không nhận được mẫu.");}
            setSaved(accepted);if(count) onNotice(`Đã nhận ${count} mẫu bạn chơi, gồm cả quyết định hold. Hãy chơi thêm seed thuộc tập còn lại trước khi train.`);
          }}>Nhận {pending} mẫu vào dữ liệu</button></div>
          {pending>available&&<p>Không đủ chỗ nhận mẫu. Hãy xuất dữ liệu hiện tại trước.</p>}
          <p className={styles.scopeNote}>{turns.filter(turn=>!turn.sample).length} nước chưa hỗ trợ (ví dụ xoay cài khe) sẽ không dùng để train. Mẫu đã nhận được tự lưu; các nước chưa nhận chỉ nằm trong tab này. Dùng seed 201 để tạo train và 205 để tạo validation.</p>
        </div>
      </div>
    </div>
  </section>;
}
