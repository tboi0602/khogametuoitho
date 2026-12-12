"use client";
import {useEffect,useRef,useState} from "react";
import {correctionSample,type ReplayCorrection} from "../../research/replay-correction";
import {FEATURE_LABELS,FEATURE_SCALES,splitForSeed,type LabSample} from "../../research/lab-data";
import LabBoard from "./LabBoard";
import styles from "./lab.module.css";

export default function ReplayCorrectionPanel({correction,onSave,onClose,onNotice}:{correction:ReplayCorrection;onSave:(sample:LabSample)=>void;onClose:()=>void;onNotice:(text:string)=>void}) {
  const [selected,setSelected]=useState(correction.originalIndex),[saved,setSaved]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus();},[]);
  const choice=correction.candidates[selected],split=splitForSeed(correction.seed);
  return <section className={styles.correction} aria-labelledby="correction-heading">
    <h3 ref={heading} tabIndex={-1} id="correction-heading">Sửa cách đặt khối {correction.piece} · seed {correction.seed}</h3>
    <p>Bàn trái là ngay trước lần đặt sai. Chọn phương án khác ở bàn phải rồi lưu nhãn; replay gốc không bị thay đổi.</p>
    <div className={styles.collectionLayout}>
      <LabBoard state={correction.before} label={`Trước khi đặt khối ${correction.piece}`}/>
      <LabBoard state={choice.state} label="Cách đặt bạn muốn dạy" preview/>
      <div className={styles.decision}>
        <p>Quyết định gốc: <strong>vị trí {correction.originalIndex+1}</strong></p>
        <label>Vị trí sửa {selected+1}/{correction.candidates.length}<input type="range" min={0} max={correction.candidates.length-1} value={selected} onChange={event=>{setSelected(Number(event.target.value));setSaved(false);}}/></label>
        <div className={styles.actions}><button disabled={selected===0} onClick={()=>{setSelected(i=>i-1);setSaved(false);}}>Cách sửa trước</button><button disabled={selected===correction.candidates.length-1} onClick={()=>{setSelected(i=>i+1);setSaved(false);}}>Cách sửa sau</button></div>
        <dl className={styles.features}>{choice.features.map((value,i)=><div key={i}><dt>{FEATURE_LABELS[i]}</dt><dd>{Math.round(value*FEATURE_SCALES[i])}</dd></div>)}</dl>
        <button className="button primary" disabled={selected===correction.originalIndex||saved} onClick={()=>{
          try{onSave(correctionSample(correction,selected));setSaved(true);onNotice(`Đã lưu cách sửa khối ${correction.piece} vào ${split}. Replay và model hiện tại được giữ nguyên; train lại để model học nhãn mới.`);}catch(error){onNotice(error instanceof Error ? error.message : "Không lưu được cách sửa.");}
        }}>{saved ? "Đã lưu cách sửa" : "Lưu cách sửa làm dữ liệu"}</button>
        {selected===correction.originalIndex&&<p>Đây vẫn là vị trí gốc. Chuyển sang cách đặt bạn cho là tốt hơn để lưu.</p>}
        <p>Mẫu vào <strong>{split}</strong>. {split==="train" ? "Lần train tiếp theo sẽ học từ nhãn sửa này." : "Seed này dành cho validation, nên nhãn không cập nhật trọng số. Dùng seed không chia hết cho 5 khi muốn tạo dữ liệu train."}</p>
        <button onClick={onClose}>Đóng chỉnh sửa, về replay</button>
      </div>
    </div>
    <p className={styles.scopeNote}>Sau khi lưu, seed này thuộc bộ dữ liệu và không còn hợp lệ để đánh giá độc lập. Hãy dành bộ seed khác cho lần đánh giá tiếp theo.</p>
  </section>;
}
