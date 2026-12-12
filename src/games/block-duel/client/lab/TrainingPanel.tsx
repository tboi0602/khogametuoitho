"use client";
import {useMemo,useState} from "react";
import {splitDataset,type EpochMetrics,type LabModel,type LabSample,type LabTrainingOptions} from "../../research/lab-data";
import {observationForSample} from "../../research/placement-observation";
import styles from "./lab.module.css";

function LossChart({rows}:{rows:EpochMetrics[]}) {
  if(!rows.length) return <p className={styles.empty}>Đồ thị loss sẽ xuất hiện khi bạn bắt đầu train.</p>;
  const max=Math.max(.01,...rows.flatMap(row=>[row.trainLoss,row.validationLoss]));
  const points=(key:"trainLoss"|"validationLoss")=>rows.map((row,i)=>`${32+i/Math.max(1,rows.length-1)*440},${150-row[key]/max*120}`).join(" ");
  return <figure className={styles.lossChart}><svg viewBox="0 0 500 180" role="img" aria-label={`Loss qua ${rows.length} epoch. Train ${rows.at(-1)!.trainLoss.toFixed(3)}, validation ${rows.at(-1)!.validationLoss.toFixed(3)}.`}>
    <path d="M32 22V150H480" fill="none" stroke="currentColor" opacity=".4"/>
    <polyline points={points("trainLoss")} fill="none" stroke="var(--blue)" strokeWidth="3"/>
    <polyline points={points("validationLoss")} fill="none" stroke="#b64050" strokeWidth="3" strokeDasharray="6 4"/>
    {rows.length===1&&<circle cx="32" cy={150-rows[0].validationLoss/max*120} r="4" fill="#b64050"/>}
    <text x="32" y="170">Epoch 1</text><text x="410" y="170">{rows.length}</text><text x="0" y="30">{max.toFixed(1)}</text>
  </svg><figcaption>Liền: train · Nét đứt: validation. Loss thấp hơn nghĩa là khớp lựa chọn tốt hơn.</figcaption></figure>;
}
export default function TrainingPanel({samples,models,busy,rows,onTrain,onCancel,onSelect,onNotice}:{samples:LabSample[];models:LabModel[];busy:boolean;rows:EpochMetrics[];onTrain:(options:LabTrainingOptions,samples:LabSample[])=>void;onCancel:()=>void;onSelect:(id:string)=>void;onNotice:(text:string)=>void}) {
  const [epochs,setEpochs]=useState(30),[learningRate,setLearningRate]=useState(.001),[seed,setSeed]=useState(42);
  const [kind,setKind]=useState<"linear"|"neural">("neural"),[personalWeight,setPersonalWeight]=useState(2);
  const [personalOnly,setPersonalOnly]=useState(false),[recoveryCount,setRecoveryCount]=useState(120);
  const [deepTargets,setDeepTargets]=useState(false);
  const selectedSamples=useMemo(()=>personalOnly ? samples.filter(s=>["human","played","correction"].includes(s.source)) : samples,[samples,personalOnly]);
  const eligible=useMemo(()=>kind==="neural" ? selectedSamples.filter(s=>observationForSample(s)!==null) : selectedSamples,[selectedSamples,kind]);
  const useDeepTargets=kind==="neural"&&!personalOnly&&deepTargets&&eligible.some(s=>s.source==="search");
  const trainCount=eligible.filter(s=>s.split==="train").length,validationCount=eligible.length-trainCount;
  const personalValidation=eligible.filter(s=>s.split==="validation"&&["human","played","correction"].includes(s.source)).length;
  return <section aria-labelledby="train-heading">
    <div className={styles.sectionIntro}><h2 id="train-heading">Train từ lựa chọn của bạn.</h2><p>Neural nhỏ đọc bàn, khối hiện tại, hold và 5 khối tiếp theo để xếp hạng nước đặt. Học từ nhãn tìm kiếm và mẫu bạn chơi; độ khớp cao chưa chứng minh chơi tốt.</p></div>
    <div className={styles.trainingLayout}>
      <form className={styles.trainingForm} onSubmit={event=>{event.preventDefault();try{splitDataset(eligible);const recovery=personalOnly||useDeepTargets ? 0 : recoveryCount;if(kind==="neural"&&samples.length+recovery>5000) throw new Error("Không đủ chỗ cho mẫu khắc phục lỗi. Giảm số mẫu bổ sung.");if(models.length+(kind==="neural" ? epochs+1 : epochs)>200)throw new Error("Lượt này sẽ vượt 200 model. Xuất model để sao lưu và giảm số epoch trước khi train.");onTrain({epochs,learningRate,seed,kind,personalWeight,neuralVersion:4,recoveryCount:recovery,...(useDeepTargets ? {residualLimit:4,rankerConditioning:"train-rms" as const,distillationTemperature:2} : {})},selectedSamples);}catch(error){onNotice(error instanceof Error ? error.message : "Chưa đủ dữ liệu.");}}}>
        <h3>{trainCount} train / {validationCount} validation</h3><p>Đang dùng {eligible.length} / {samples.length} mẫu. Có {samples.filter(s=>s.source==="played").length} mẫu bạn chơi, {samples.filter(s=>s.source==="search").length} mẫu từ tìm kiếm, {samples.filter(s=>s.source==="generated").length} mẫu bot một nước và {samples.filter(s=>s.source==="correction").length} mẫu sửa replay. Mỗi seed thuộc đúng một tập.</p>
        <label>Loại model<select value={kind} disabled={busy} onChange={e=>{const next=e.target.value as "linear"|"neural";setKind(next);setLearningRate(next==="neural" ? .001 : .05);}}><option value="neural">Neural v4 · nhận biết giếng và hàng chờ I</option><option value="linear">Tuyến tính · 10 đặc trưng</option></select></label>
        {kind==="neural"&&<p>{eligible.length} mẫu có đủ thông tin công khai; {selectedSamples.length-eligible.length} mẫu thiếu ngữ cảnh được giữ nguyên và không dùng cho neural. Worker kiểm tra lại bàn sau từng cách đặt. V4 học giếng trống, hàng chờ I, nguy cơ chồng cao và nền xếp hạng từ toàn bộ cấu trúc bàn rồi học thêm quan hệ giữa bàn, hold và next. Chỉ dùng trọng số khi tự chơi. Tạo thêm tuyến tính 10 đặc trưng để đối chiếu cùng tập mẫu. Chọn neural bằng ván tự chơi ở seed validation, kết hợp sống sót, ăn 4 hàng và giữ giếng phải.</p>}
        {kind==="neural"&&validationCount>0&&personalValidation===0&&<p>Validation chưa có mẫu cá nhân đủ ngữ cảnh. Chơi thêm mẫu ở seed 205 để kiểm tra model có học đúng phong cách của bạn.</p>}
        <label>Ưu tiên mẫu cá nhân<select value={personalWeight} disabled={busy} onChange={e=>setPersonalWeight(Number(e.target.value))}><option value={1}>1× · ngang nhãn tìm kiếm</option><option value={2}>2× · ưu tiên cách bạn chơi</option><option value={3}>3× · nhấn mạnh mẫu cá nhân</option><option value={5}>5× · ưu tiên mạnh phong cách của bạn</option></select></label>
        <label className={styles.personalFilter}><input type="checkbox" checked={personalOnly} disabled={busy} onChange={e=>setPersonalOnly(e.target.checked)}/>Chỉ học mẫu tôi chơi, tự đặt và sửa</label>
        {personalOnly&&<p>Không dùng nhãn tìm kiếm, bot hoặc gợi ý bot trong lượt train này. Bỏ chọn để học cả mẫu tìm kiếm. Cần mẫu cá nhân ở cả train và validation, ví dụ seed 201 và 205.</p>}
        {kind==="neural"&&!personalOnly&&<><label className={styles.personalFilter}><input type="checkbox" checked={deepTargets} disabled={busy||!eligible.some(s=>s.source==="search")} onChange={e=>{setDeepTargets(e.target.checked);if(e.target.checked){setPersonalWeight(5);setRecoveryCount(0);}}}/>Thử nghiệm: học điểm nhiều nước từ mẫu tìm kiếm</label><p>Chấm trước ba nước, ưu tiên giữ giếng phải và tránh lỗ. Lần đầu có thể mất nhiều phút; tiến độ hiện phía trên và điểm đã lưu được dùng lại sau khi dừng. Mẫu bạn chơi vẫn dùng lựa chọn gốc. Neural tự chơi chỉ dùng trọng số, không tìm kiếm.</p></>}
        {kind==="neural"&&!personalOnly&&!useDeepTargets&&<label>Mẫu khắc phục lỗi<input type="number" min={0} max={240} step={10} required value={recoveryCount} disabled={busy} onChange={e=>setRecoveryCount(Number(e.target.value))}/><small>Thử 120. Cho neural đi rồi tìm kiếm dạy lại các thế nó gặp; lưu thêm nhãn tìm kiếm, giữ nguyên mẫu cá nhân. 0 để tắt.</small></label>}
        <label>Epoch<input type="number" min={1} max={200} required value={epochs} onChange={e=>setEpochs(Number(e.target.value))} disabled={busy}/><small>Số lượt đi qua toàn bộ dữ liệu train. Thử 30 trước.</small></label>
        <label>Learning rate<input type="number" min={.001} max={kind==="neural" ? .02 : .5} step={.001} required value={learningRate} onChange={e=>setLearningRate(Number(e.target.value))} disabled={busy}/><small>{kind==="neural" ? "Thử 0,001 cho phần neural. Nền cấu trúc học tự động trước; tuyến tính đối chiếu dùng SGD 0,05." : "Thử 0,05 với SGD."}</small></label>
        <label>Seed huấn luyện<input type="number" min={0} max={2147483647} required value={seed} onChange={e=>setSeed(Number(e.target.value))} disabled={busy}/></label>
        <div className={styles.actions}><button className="button primary" disabled={busy||!trainCount||!validationCount}>Bắt đầu train</button>{busy&&<button type="button" onClick={onCancel}>Dừng tác vụ</button>}</div>
        {(!trainCount||!validationCount)&&<p className={styles.empty}>Quay lại bước 1: thêm mẫu ở seed 101 và 105 để có cả hai tập.</p>}
      </form>
      <div><h3>Theo dõi quá trình học</h3><LossChart rows={rows}/>
        {useDeepTargets&&<p>Loss và độ khớp bên dưới đối chiếu nhãn gốc. Lượt này học thêm phân phối điểm của các nước đặt; hãy đánh giá bằng ván tự chơi dài trước khi chọn model.</p>}
        {rows.length>0&&<p role="status">Epoch {rows.at(-1)!.epoch} · Độ khớp validation {(rows.at(-1)!.validationAccuracy*100).toFixed(1)}% · Loss {rows.at(-1)!.validationLoss.toFixed(3)}</p>}
        <h3 className={styles.subheading}>Checkpoint gần đây</h3>
        {models.length ? <div className={styles.tableScroll}><table><thead><tr><th>Checkpoint</th><th>Val. loss</th><th>Khớp</th><th>Thao tác</th></tr></thead><tbody>{models.slice(-10).reverse().map(model=><tr key={model.id}><th scope="row">{model.name}</th><td>{model.metrics.validationLoss.toFixed(3)}{model.selection&&<small> · {model.selection.pieces}/{model.selection.maxPieces*model.selection.seeds.length} khối · {model.selection.quads} lần ăn 4</small>}</td><td>{(model.metrics.validationAccuracy*100).toFixed(0)}%</td><td><button type="button" onClick={()=>onSelect(model.id)}>Xem model chơi</button></td></tr>)}</tbody></table></div> : <p className={styles.empty}>Chưa có checkpoint. Mỗi epoch hoàn tất sẽ tạo một bản để bạn chọn.</p>}
        <p className={styles.scopeNote}>Train chạy ở Web Worker trên CPU của máy bạn. Dừng sẽ giữ các epoch đã hoàn tất; bắt đầu lại là một lượt train mới.</p>
      </div>
    </div>
  </section>;
}
