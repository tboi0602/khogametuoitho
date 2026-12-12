"use client";
import {loadBundledModels,BUNDLED_NEURAL_ID} from "./bundled-model";
import RefinementPanel from "./RefinementPanel";
import Link from "next/link";
import {useState} from "react";
import {ArrowLeft,ArrowRight,Flask} from "@phosphor-icons/react";
import {downloadJson} from "./storage";
import {useLabStore} from "./useLabStore";
import {useLabWorker} from "./useLabWorker";
import SearchDataPanel from "./SearchDataPanel";
import QuickDataPanel from "./QuickDataPanel";
import LiveDemonstrationPanel from "./LiveDemonstrationPanel";
import CollectionPanel from "./CollectionPanel";
import TrainingPanel from "./TrainingPanel";
import PlayPanel from "./PlayPanel";
import styles from "./lab.module.css";
import type {SearchOptions} from "../../research/right-well-search";
import {DEFAULT_SEARCH} from "../../research/right-well-search";
import {LAB_VERSION,type LabModel} from "../../research/lab-data";

const STAGES=["Tạo dữ liệu","Train model","Xem & đánh giá"];
export default function AILab() {
  const store=useLabStore();
  const [presetSession,setPresetSession]=useState(0),[bundled,setBundled]=useState<LabModel[]>([]),[loadingBundled,setLoadingBundled]=useState(false);
  const models=[...bundled.filter(m=>!store.models.some(saved=>saved.id===m.id)),...store.models];
  const [stage,setStage]=useState(0),[preferredId,setPreferredId]=useState("heuristic"),[notice,setNotice]=useState("");
  const [benchmarkMeta,setBenchmarkMeta]=useState<{model:string;checkpoint:LabModel;seeds:number[];maxPieces:number;search:SearchOptions|null;baseline?:LabModel|null}|null>(null);
  const job=useLabWorker(store.addModel,setPreferredId,store.addSamples,store.acceptSearch);
  const selectedModel=models.find(model=>model.id===preferredId);
  return <main className={styles.lab}>
    <header className={styles.header}><Link href="/games/block-duel/"><ArrowLeft size={18}/> Block Duel</Link><span><Flask size={20}/> Phòng nghiên cứu solo</span></header>
    <div className={styles.intro}><div><h1>AI Lab</h1><p>Bạn tạo dữ liệu. Model học cách đặt khối.<br/>Rồi cùng xem nó đã học được gì.</p></div><div className={styles.method}><strong>Học từ mẫu · tinh chỉnh bằng tự chơi</strong><p>Chạy trên máy bạn, ngay trong trình duyệt. Không kết nối phòng đấu online.</p></div></div>
    <section className={styles.nextStage} aria-labelledby="bundled-heading"><h2 id="bundled-heading">Xem Neural giếng phải</h2><p>V30 tự đặt khối và hold, ưu tiên ăn 4 hàng. Trong bài kiểm tra riêng 40 ván × 500 khối, model có 1.278 lần ăn 4 và 3 ván chết sớm; chưa vượt tìm kiếm về độ ổn định.</p><button className="button primary" disabled={!store.loaded||!!job.busy||loadingBundled} onClick={async()=>{setLoadingBundled(true);try{const pair=await loadBundledModels();setBundled(pair);setPresetSession(previous=>previous+1);setPreferredId(BUNDLED_NEURAL_ID);setStage(2);setNotice("Đã chọn Neural V30 · tự chơi không tìm kiếm. Model dùng sẵn không ghi vào kho mẫu hoặc checkpoint cá nhân.");}catch(error){setNotice(error instanceof Error ? error.message : "Không tải được model.");}finally{setLoadingBundled(false);}}}>{loadingBundled ? "Đang tải Neural V30…" : "Chơi Neural V30"}</button></section>
    <nav className={styles.stages} aria-label="Các giai đoạn AI Lab">{STAGES.map((title,index)=><button key={title} aria-current={stage===index ? "step" : undefined} onClick={()=>setStage(index)}>{title}<span>{index===0 ? `${store.samples.length} mẫu` : index===1 ? `${store.models.length} checkpoint` : "Chơi solo"}</span></button>)}</nav>
    {!store.loaded&&<p role="status">Đang khôi phục dữ liệu đã lưu…</p>}
    {notice&&<p className={styles.notice} role="status">{notice}</p>}
    {job.message&&<p className={styles.notice} role="status">{job.message}</p>}
    {job.busy&&<p className={styles.jobStatus} role="status">{job.busy==="search-data" ? `Đang tạo mẫu tìm kiếm · ${store.searchRun?.created??0}/${store.searchRun?.target??0}` : job.busy==="generate" ? `Đang tạo · ${job.generated.created} mẫu · ${job.generated.quads} lần xóa 4 hàng` : job.busy==="refine" ? "Đang tinh chỉnh qua tự chơi · tìm kiếm tắt" : job.busy==="train" ? `Đang train · ${job.progress.length} epoch hoàn tất` : `Đang đánh giá · ${job.rows.length} ván hoàn tất`}<button onClick={job.cancel}>Dừng tác vụ</button></p>}
    {!job.busy&&job.generated.created>0&&<p className={styles.notice}>Đã tạo {job.generated.created} mẫu giếng phải, có {job.generated.quads} lần xóa 4 hàng.</p>}
    <div hidden={stage!==0}><SearchDataPanel samples={store.samples} run={store.searchRun} loaded={store.loaded} busy={!!job.busy} running={job.busy==="search-data"} onStart={run=>{store.setSearchRun(run);setNotice("");job.searchData(run);}} onPause={job.cancel} onNotice={setNotice}/><LiveDemonstrationPanel enabled={stage===0&&store.loaded&&!job.busy} available={5000-store.samples.length} onSample={store.addSample} onNotice={setNotice}/><details className={styles.guide}><summary>Tạo nhanh bằng bot giếng phải</summary><QuickDataPanel samples={store.samples} disabled={!store.loaded||!!job.busy} onGenerate={job.generate}/></details><details className={styles.guide}><summary>Chọn từng vị trí để tạo mẫu</summary><CollectionPanel loaded={store.loaded&&!job.busy} samples={store.samples} onSample={store.addSample} onNotice={setNotice}/></details><div className={styles.nextStage}><p>Nhận mẫu train và validation rồi sang bước tiếp theo.</p><button onClick={()=>setStage(1)}>Sang bước train <ArrowRight size={16}/></button></div></div>
    <div hidden={stage!==1}><TrainingPanel samples={store.samples} models={models} busy={!!job.busy||!store.loaded} rows={job.progress} onTrain={(options,samples)=>{setNotice("");job.train(samples,options);}} onCancel={job.cancel} onSelect={id=>{setPreferredId(id);setStage(2);}} onNotice={setNotice}/><RefinementPanel preferredId={preferredId} models={models} samples={store.samples} busy={!!job.busy||!store.loaded} onRefine={(model,options)=>{setNotice("");job.refine(model,store.samples,options,[...new Set([...store.samples.map(s=>s.seed),...store.models.flatMap(m=>m.dataSeeds)])]);}} onNotice={setNotice}/><div className={styles.nextStage}><p>Đã có checkpoint? Chọn model rồi quan sát trên bàn chơi.</p><button onClick={()=>setStage(2)}>Sang bước xem model <ArrowRight size={16}/></button></div></div>
    {stage===2&&<PlayPanel key={presetSession} models={models} preferredId={preferredId} busy={!!job.busy} benchmarkRows={job.rows} benchmarkName={benchmarkMeta?.model??""} onSaveCorrection={store.addSample} onSelectModel={setPreferredId} onBenchmark={(model,seeds,maxPieces,search,baseline)=>{
      const actualSearch=model.model.kind==="neural-placement" ? search??DEFAULT_SEARCH : search;
      setNotice("");setBenchmarkMeta({model:`${model.name} · ${model.model.kind==="neural-placement" ? "4 chế độ · " : ""}${actualSearch ? `tìm kiếm ${actualSearch.depth} khối / ${actualSearch.width} nhánh` : "chấm một nước"}`,checkpoint:model,seeds,maxPieces,search:actualSearch,baseline});job.benchmark(model,[...new Set(store.samples.map(s=>s.seed))],seeds,maxPieces,actualSearch,baseline);
    }} onCancel={job.cancel} onNotice={setNotice}/>}
    <section className={styles.files} aria-labelledby="files-heading"><div><h2 id="files-heading">Giữ lại thí nghiệm của bạn</h2><p>{store.storageMessage}</p><small>Tối đa 5.000 mẫu và 200 checkpoint trên máy. Xuất checkpoint quan trọng trước khi train thêm.</small></div>
      <div className={styles.fileActions}>
        <button disabled={!store.loaded||!store.samples.length} onClick={store.exportData}>Xuất dữ liệu JSON</button>
        <label>Nhập thêm dữ liệu<input type="file" accept=".json,application/json" disabled={!store.loaded||!!job.busy} onChange={async event=>{
          const input=event.currentTarget,file=input.files?.[0];if(!file) return;
          try{const count=await store.importData(file);setNotice(`Đã nhập ${count} mẫu. Mẫu trùng mã được thay bằng nhãn trong tệp.`);}catch(error){setNotice(error instanceof Error ? error.message : "Không nhập được dữ liệu.");}finally{input.value="";}
        }}/></label>
        <button disabled={!selectedModel} onClick={()=>{if(selectedModel) downloadJson(`block-duel-model-epoch-${selectedModel.metrics.epoch}.json`,selectedModel);}}>Xuất model đang chọn</button>
        <label>Nhập model<input type="file" accept=".json,application/json" disabled={!store.loaded||!!job.busy} onChange={async event=>{
          const input=event.currentTarget,file=input.files?.[0];if(!file) return;
          try{const model=await store.importModel(file);setPreferredId(model.id);setNotice(`Đã nhập ${model.name}. Chọn model trong danh sách ở bước 3 để xem chơi.`);}catch(error){setNotice(error instanceof Error ? error.message : "Không nhập được model.");}finally{input.value="";}
        }}/></label>
        <button disabled={!job.rows.length||!benchmarkMeta||!!job.busy} onClick={()=>downloadJson("block-duel-evaluation.json",{kind:"block-duel-evaluation",version:LAB_VERSION,...benchmarkMeta,status:job.benchmarkStatus,expectedEpisodes:(benchmarkMeta?.seeds.length??0)*(benchmarkMeta?.checkpoint.model.kind==="neural-placement" ? 4 : 2),episodes:job.rows})}>Xuất kết quả đánh giá</button>
        <button disabled={!store.loaded||!!job.busy||(!store.samples.length&&!store.models.length)} onClick={()=>{store.clearLab();setPreferredId("heuristic");setStage(0);setNotice("Đã dọn dữ liệu và model trên Lab. Có thể hoàn tác trong tab này trước khi tải lại trang.");}}>Dọn dữ liệu Lab</button>
        {store.canUndo&&<button onClick={()=>{try{store.restoreLab();setNotice("Đã khôi phục dữ liệu và model.");}catch(error){setNotice(error instanceof Error ? error.message : "Không khôi phục được.");}}}>Hoàn tác dọn dữ liệu</button>}
      </div>
    </section>
    <details className={styles.guide}><summary>Hướng dẫn một thí nghiệm đầu tiên</summary><ol><li>Chơi mẫu seed <strong>201</strong> và <strong>205</strong>, dùng C để hold. Nhận mẫu đúng ý rồi tạo thêm dữ liệu từ tìm kiếm.</li><li>Chọn Neural v4, bỏ lọc chỉ mẫu cá nhân để dùng cả nhãn tìm kiếm. Mẫu thiếu bàn/hold/next vẫn được giữ cho tuyến tính.</li><li>Thử 30 epoch, learning rate 0,001, ưu tiên mẫu cá nhân 2 lần và seed huấn luyện 42. Thêm 120 mẫu khắc phục lỗi để học các thế neural tự tạo; giữ nguyên mẫu bạn chơi.</li><li>Lab chọn checkpoint qua ván tự chơi trên seed validation. Xem model tự chọn hoặc kết hợp tìm kiếm; sửa các nước chưa đúng ý rồi train lại. Có thể tinh chỉnh v4 bằng tự chơi ở bước 2, giữ nguyên nhãn mẫu.</li><li>Dùng seed mới để so sánh neural, tuyến tính, tìm kiếm và neural + tìm kiếm. Xuất checkpoint neural cùng checkpoint tuyến tính đối chiếu để giữ thí nghiệm.</li></ol><p>Neural v4 149 → 24 → 1 với nền xếp hạng 149 đặc trưng học từ dữ liệu, xếp hạng nước đặt và hold; có thể tinh chỉnh policy bằng phần thưởng tự chơi; chưa điều khiển từng frame. Không dùng RNG hoặc túi khối ẩn. Độ khớp nhãn cao chưa bảo đảm tự chơi tốt.</p></details>
  </main>;
}
