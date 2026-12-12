"use client";
import {useState} from "react";
import type {LabModel,LabSample} from "../../research/lab-data";
import type {RefinementOptions} from "../../research/policy-refinement";
import {refinementSeeds} from "../../research/refinement-run";
import styles from "./lab.module.css";
export default function RefinementPanel({models,samples,busy,preferredId,onRefine,onNotice}:{models:LabModel[];samples:LabSample[];busy:boolean;preferredId:string;onRefine:(model:LabModel,options:RefinementOptions)=>void;onNotice:(text:string)=>void}) {
 const available=models.filter(m=>m.model.kind==="neural-placement"&&m.model.input==="well-ranker-v4"),[chosen,setChosen]=useState(""),[generations,setGenerations]=useState(6),[seedStart,setSeedStart]=useState(41001),[population,setPopulation]=useState(8),[maxPieces,setMaxPieces]=useState(150),[trainingSeeds,setTrainingSeeds]=useState(4),[validationSeeds,setValidationSeeds]=useState(2),[seedBatchSize,setSeedBatchSize]=useState(4);
 const model=available.find(m=>m.id===chosen)??available.find(m=>m.id===preferredId)??available.at(-1);
 return <section aria-labelledby="refine-heading" className={styles.nextStage}><form className={styles.refinementForm} onSubmit={e=>{e.preventDefault();try {if(!model)throw new Error("Train hoặc nhập model v4 trở lên trước.");const reserved=[...new Set([...samples.map(s=>s.seed),...models.flatMap(m=>m.dataSeeds)])],seeds=refinementSeeds(seedStart,reserved,{training:trainingSeeds,validation:validationSeeds});onRefine(model,{...seeds,generations,population,maxPieces,seed:782,seedBatchSize:Math.min(seedBatchSize,trainingSeeds),wellWeight:1000,quadWeight:25,structuredProbes:true,survivalFirst:true,terminalProbes:true});}catch(error){onNotice(error instanceof Error ? error.message : "Không khởi động được tinh chỉnh.");}}}>
  <h3 id="refine-heading">Tự chơi để giữ giếng tốt hơn</h3><p>Thử các bộ trọng số qua ván solo, ưu tiên sống, ăn 4 hàng và giếng phải trống. Không gọi tìm kiếm khi tự chơi; không đổi nhãn mẫu. Giữ bộ tốt nhất trên seed validation riêng. Cần dataset đúng với checkpoint để đối chiếu các mẫu đã học.</p>
  <label>Model để tinh chỉnh<select value={model?.id??""} disabled={busy||!model} onChange={e=>setChosen(e.target.value)}>{!model&&<option value="">Train v4 trước</option>}{available.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
  <label>Số vòng tự chơi<input type="number" min={1} max={100} required value={generations} disabled={busy} onChange={e=>setGenerations(Number(e.target.value))}/></label>
  <label>Bộ trọng số mỗi vòng<input type="number" min={4} max={32} required value={population} disabled={busy} onChange={e=>setPopulation(Number(e.target.value))}/></label>
  <label>Khối tối đa mỗi ván tự chơi<input type="number" min={10} max={500} required value={maxPieces} disabled={busy} onChange={e=>setMaxPieces(Number(e.target.value))}/></label>
  <label>Seed tự chơi bắt đầu<input type="number" min={0} max={2147483500} required value={seedStart} disabled={busy} onChange={e=>setSeedStart(Number(e.target.value))}/><small>Chọn seed mới, bỏ qua seed đã có trong mẫu hoặc model. Bộ tập và bộ chọn trọng số tách riêng; không dùng lại các seed này để kiểm tra cuối.</small></label>
  <details className={styles.refinementDetails}><summary>Bộ seed nâng cao · {trainingSeeds} tập / {validationSeeds} chọn trọng số</summary><div className={styles.refinementSeedFields}>
   <label>Seed trong bộ tập<input type="number" min={1} max={128} required value={trainingSeeds} disabled={busy} onChange={e=>setTrainingSeeds(Number(e.target.value))}/><small>Luân phiên các seed này qua từng vòng tự chơi.</small></label>
   <label>Seed chọn trọng số<input type="number" min={1} max={40} required value={validationSeeds} disabled={busy} onChange={e=>setValidationSeeds(Number(e.target.value))}/><small>Cùng bộ riêng này được dùng để so các bộ trọng số trong suốt lượt.</small></label>
   <label>Ván tập mỗi vòng<input type="number" min={1} max={trainingSeeds} required value={Math.min(seedBatchSize,trainingSeeds)} disabled={busy} onChange={e=>setSeedBatchSize(Number(e.target.value))}/><small>Chỉ chạy một phần bộ tập mỗi vòng để giảm thời gian chờ.</small></label>
  </div><p>Bộ lớn kiểm tra model trên nhiều chuỗi khối hơn và mất nhiều thời gian hơn. Sau khi chọn được model, hãy đánh giá bằng seed mới.</p></details>
  <p>Chạy trên CPU, có thể mất vài phút. Dừng ở thanh tiến độ sẽ giữ checkpoint hoàn tất; lượt mới bắt đầu từ model bạn chọn.</p><button className="button primary" disabled={busy||!model}>Tinh chỉnh bằng tự chơi</button>
 </form></section>;
}
