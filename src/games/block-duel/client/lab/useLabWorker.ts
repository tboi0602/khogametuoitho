"use client";
import type {RefinementOptions} from "../../research/policy-refinement";
import {useEffect,useRef,useState} from "react";
import type {EpochMetrics,LabModel,LabSample,LabTrainingOptions} from "../../research/lab-data";
import {betterCheckpoint} from "../../research/model-selection";
import type {SearchDataRun} from "../../research/search-data";
import type {SearchOptions} from "../../research/right-well-search";
import type {BenchmarkRow,LabRequest,LabResponse} from "./worker-protocol";

export function useLabWorker(onModel:(model:LabModel)=>void,onBest:(id:string)=>void,onSamples:(samples:LabSample[])=>void,onSearch:(sample:LabSample,run:SearchDataRun)=>void) {
  const worker=useRef<Worker|null>(null),jobId=useRef("");
  const callbacks=useRef({onModel,onBest,onSamples,onSearch});
  useEffect(()=>{callbacks.current={onModel,onBest,onSamples,onSearch};},[onModel,onBest,onSamples,onSearch]);
  const [busy,setBusy]=useState<"train"|"benchmark"|"generate"|"search-data"|"refine"|null>(null),[progress,setProgress]=useState<EpochMetrics[]>([]),[rows,setRows]=useState<BenchmarkRow[]>([]),[message,setMessage]=useState("");
  const [generated,setGenerated]=useState({created:0,quads:0,seed:0});
  const [benchmarkStatus,setBenchmarkStatus]=useState<"idle"|"running"|"completed"|"stopped"|"error">("idle");
  useEffect(()=>()=>worker.current?.terminate(),[]);
  const start=(request:LabRequest)=>{
    worker.current?.terminate();jobId.current=request.id;setBusy(request.type);setMessage("");
    if(request.type==="train") setProgress([]);else if(request.type==="generate") setGenerated({created:0,quads:0,seed:0});else if(request.type==="benchmark") {setRows([]);setBenchmarkStatus("running");}
    let best:LabModel|null=null;
    try {
      const instance=new Worker(new URL("./lab.worker.ts",import.meta.url));worker.current=instance;
      instance.onmessage=({data}:MessageEvent<LabResponse>)=>{
        if(data.id!==jobId.current) return;
        if(data.type==="refinement-progress") {const p=data.progress;setMessage(`Tinh chỉnh vòng ${p.generation}/${p.generations} · ${p.phase==="train" ? "tự chơi" : "validation"} ${p.candidate}/${p.population}. Tìm kiếm tắt; giữ nguyên nhãn mẫu.`);}
        else if(data.type==="teacher-progress") {const p=data.progress;setMessage(`Đang chấm sâu mẫu tìm kiếm: ${p.created}/${p.target} · dùng lại ${p.reused} mẫu đã chấm. ${p.cacheAvailable ? "Dừng rồi train lại sẽ dùng tiếp điểm đã lưu." : "Không lưu được cache; giữ tab mở để hoàn tất lượt này."} Mẫu bạn chơi giữ nguyên.`);}
        else if(data.type==="train-recovery") {callbacks.current.onSamples([data.sample]);setMessage(`Đang thu mẫu khắc phục lỗi: ${data.created}/${data.target}. Mẫu hoàn tất được lưu riêng, giữ nguyên mẫu bạn chơi.`);}
        else if(data.type==="search-sample") callbacks.current.onSearch(data.sample,data.run);
        else if(data.type==="epoch") {
          callbacks.current.onModel(data.checkpoint);
          const relevant=request.type!=="train"||(request.options.kind==="neural" ? data.checkpoint.model.kind==="neural-placement" : data.checkpoint.model.kind==="linear-placement");
          if(relevant&&request.type!=="refine") setProgress(previous=>[...previous,data.checkpoint.metrics]);
          if(relevant&&betterCheckpoint(data.checkpoint,best)) {best=data.checkpoint;if(request.type==="refine") callbacks.current.onBest(best.id);}
        } else if(data.type==="generated") {callbacks.current.onSamples(data.samples);setGenerated({created:data.created,quads:data.quads,seed:data.seed});}
        else if(data.type==="benchmark-row") setRows(previous=>[...previous,data.row]);
        else {
          setBusy(null);instance.terminate();worker.current=null;
          if(request.type==="benchmark") setBenchmarkStatus(data.type==="error" ? "error" : "completed");
          if(data.type==="error") setMessage(data.message);
          else {if(best) callbacks.current.onBest(best.id);setMessage(request.type==="refine" ? "Tinh chỉnh xong. Đã chọn trọng số tự chơi tốt nhất trên seed validation riêng; dữ liệu mẫu giữ nguyên." : request.type==="search-data" ? "Đã tạo xong mẫu từ tìm kiếm. Bạn có thể train với nguồn mẫu mới." : request.type==="generate" ? "Đã tạo xong dữ liệu giếng phải. Hãy sang bước train." : request.type==="train" ? "Train xong. Neural v2–v4 chọn checkpoint bằng khả năng tự chơi trên seed validation; model cũ và tuyến tính dùng validation loss." : "Đánh giá xong. So sánh từng seed trước khi kết luận.");}
        }
      };
      instance.onerror=event=>{event.preventDefault();if(request.id!==jobId.current) return;setMessage("Worker gặp lỗi. Dữ liệu đã tạo vẫn được giữ; hãy thử lại với ít mẫu hoặc ít epoch hơn.");setBusy(null);if(request.type==="benchmark") setBenchmarkStatus("error");instance.terminate();worker.current=null;};
      instance.postMessage(request);
    } catch {setBusy(null);if(request.type==="benchmark") setBenchmarkStatus("error");setMessage("Không khởi tạo được Web Worker trên trình duyệt này.");}
  };
  const cancel=()=>{jobId.current="";worker.current?.terminate();worker.current=null;if(busy==="benchmark") setBenchmarkStatus("stopped");setBusy(null);setMessage(busy==="refine" ? "Đã dừng tinh chỉnh. Checkpoint hoàn tất và dữ liệu mẫu vẫn được giữ; có thể chọn checkpoint đó làm điểm xuất phát cho lượt mới." : busy==="search-data" ? "Đã dừng tạo mẫu tìm kiếm. Bấm Tiếp tục để nối lại từ mẫu hoàn tất gần nhất." : busy==="generate" ? "Đã dừng. Các mẫu hoàn tất vẫn được giữ." : busy==="benchmark" ? "Đã dừng đánh giá. Kết quả hiện tại chưa đủ số ván đã yêu cầu." : "Đã dừng. Mẫu bổ sung và checkpoint hoàn tất vẫn được giữ. Bật lại cùng cách học điểm nhiều nước để dùng tiếp điểm đã lưu; các epoch sẽ train lại từ đầu.");};
  return {busy,progress,rows,generated,message,cancel,benchmarkStatus,
    refine:(model:LabModel,samples:LabSample[],options:RefinementOptions,reservedSeeds:number[])=>start({type:"refine",id:crypto.randomUUID(),model,samples,options,reservedSeeds}),
    searchData:(run:SearchDataRun)=>start({type:"search-data",id:crypto.randomUUID(),run}),
    generate:(count:number,seedStart:number,reservedSeeds:number[])=>start({type:"generate",id:crypto.randomUUID(),count,seedStart,reservedSeeds}),
    train:(samples:LabSample[],options:LabTrainingOptions)=>start({type:"train",id:crypto.randomUUID(),samples,options}),
    benchmark:(model:LabModel,reservedSeeds:number[],seeds:number[],maxPieces:number,search:SearchOptions|null,baseline?:LabModel|null)=>start({type:"benchmark",id:crypto.randomUUID(),model,reservedSeeds,seeds,maxPieces,search,baseline})};
}
