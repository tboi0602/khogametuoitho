"use client";
import {useMemo,useState} from "react";
import {newEpisode,placements} from "../../research/environment";
import {choose,DEFAULT_WEIGHTS} from "../../research/policy";
import {FEATURE_LABELS,FEATURE_SCALES,sampleFromChoice,splitForSeed,validSeed,type LabSample} from "../../research/lab-data";
import LabBoard from "./LabBoard";
import styles from "./lab.module.css";

export default function CollectionPanel({loaded,samples,onSample,onNotice}:{loaded:boolean;samples:LabSample[];onSample:(sample:LabSample)=>void;onNotice:(text:string)=>void}) {
  const [seedInput,setSeedInput]=useState("101"),[seed,setSeed]=useState(101),[state,setState]=useState(()=>newEpisode(101)),[selection,setSelection]=useState(0);
  const [assisted,setAssisted]=useState(false);
  const candidates=useMemo(()=>placements(state),[state]);
  const selected=candidates[Math.min(selection,candidates.length-1)];
  const training=samples.filter(s=>s.split==="train").length,validation=samples.length-training;
  const start=()=>{
    const next=Number(seedInput);
    if(!seedInput.trim()||!validSeed(next)) {onNotice("Seed phải là số nguyên từ 0 đến 2147483647.");return;}
    setSeed(next);setState(newEpisode(next));setSelection(0);setAssisted(false);onNotice(`Đã mở seed ${next} · tập ${splitForSeed(next)}.`);
  };
  const save=()=>{
    if(!selected) return;
    try {onSample(sampleFromChoice(seed,state,candidates,Math.min(selection,candidates.length-1),assisted ? "assisted" : "human"));setState(selected.state);setSelection(0);setAssisted(false);onNotice("Đã lưu lựa chọn của bạn và đặt khối. Tiếp tục chọn vị trí cho khối mới.");}
    catch(error) {onNotice(error instanceof Error ? error.message : "Không lưu được mẫu.");}
  };
  return <section aria-labelledby="collect-heading">
    <div className={styles.sectionIntro}><h2 id="collect-heading">Bạn chỉ cho AI cách đặt khối.</h2><p>Chọn một vị trí hợp lệ, xem bàn sau khi đặt rồi lưu lựa chọn của bạn. Chưa cần train ở bước này.</p></div>
    <div className={styles.sessionBar}><label>Seed ván<input type="number" min={0} max={2147483647} value={seedInput} onChange={e=>setSeedInput(e.target.value)}/></label><button onClick={start} disabled={!loaded}>Mở ván theo seed</button><span>Đang dùng <strong>{seed}</strong> · {splitForSeed(seed)==="train" ? "Train" : "Validation"}</span></div>
    <div className={styles.collectionLayout}>
      <LabBoard state={state} label={`Bàn hiện tại · khối ${state.pieces+1}`}/>
      <LabBoard state={selected?.state??state} label="Sau khi đặt & xóa hàng" preview/>
      <div className={styles.decision}>
        <h3>Chọn cách đặt</h3><p>{state.lines} hàng đã xóa · {state.pieces} khối đã chốt</p>
        {selected ? <>
          <label>Vị trí {selection+1}/{candidates.length}<input type="range" min={0} max={candidates.length-1} value={selection} onChange={e=>{setSelection(Number(e.target.value));setAssisted(false);}}/></label>
          <div className={styles.actions}><button disabled={selection===0} onClick={()=>{setSelection(i=>i-1);setAssisted(false);}}>Vị trí trước</button><button disabled={selection===candidates.length-1} onClick={()=>{setSelection(i=>i+1);setAssisted(false);}}>Vị trí sau</button></div>
          <dl className={styles.features}>{selected.features.map((value,i)=><div key={i}><dt>{FEATURE_LABELS[i]}</dt><dd>{Math.round(value*FEATURE_SCALES[i])}</dd></div>)}</dl>
          <button className="button primary" disabled={!loaded} onClick={save}>Lưu lựa chọn & đặt khối</button>
          <button className={styles.textButton} onClick={()=>{setSelection(choose(candidates,DEFAULT_WEIGHTS));setAssisted(true);}}>Xem gợi ý của bot quy tắc</button>
          {assisted&&<p>Đang chọn gợi ý của bot. Khi lưu, mẫu sẽ được ghi là có hỗ trợ.</p>}
        </> : <p role="status">Ván đã top-out. Mở seed khác để tiếp tục tạo dữ liệu.</p>}
        <div className={styles.notebook}><strong>{training} mẫu train · {validation} mẫu validation</strong><p>Seed chia hết cho 5 vào validation; các seed khác vào train. Bắt đầu với 101, sau đó đổi sang 105. Cùng một thế được ghi lại sẽ thay nhãn cũ.</p></div>
      </div>
    </div>
    <p className={styles.scopeNote}>Các lựa chọn gồm đặt ngay hoặc hold trước, rồi xoay ở vùng sinh, dịch trái/phải và thả chốt. Chưa có xoay cài khe. Muốn chơi bằng phím, dùng chế độ chơi mẫu phía trên.</p>
  </section>;
}
