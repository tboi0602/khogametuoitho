import {refineLabModels} from "../../research/refinement-run";
import {nextSearchData,parseSearchDataRun} from "../../research/search-data";
import {trainLabModels} from "../../research/lab-training";
import {compareNeural} from "../../research/neural-comparison";
import {LAB_VERSION,parseDataset,parseLabModel,validSeed} from "../../research/lab-data";
import {runEpisode} from "../../research/episode";
import {DEFAULT_WEIGHTS} from "../../research/policy";
import {generateRightWellData} from "../../research/right-well-data";
import type {LabRequest,LabResponse} from "./worker-protocol";
import {prepareTeacherTargets} from "./teacher-target-cache";

const worker=self as unknown as {onmessage:((event:MessageEvent<LabRequest>)=>void)|null;postMessage:(message:LabResponse)=>void};
worker.onmessage=async({data})=>{
  try {
    if(data.type==="refine") {
      const model=parseLabModel(data.model),samples=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:data.samples});
      for(const checkpoint of refineLabModels(data.id,model,samples,data.options,data.reservedSeeds,progress=>worker.postMessage({type:"refinement-progress",id:data.id,progress}))) worker.postMessage({type:"epoch",id:data.id,checkpoint});
      worker.postMessage({type:"done",id:data.id});
    } else if(data.type==="search-data") {
      let run=parseSearchDataRun(data.run);
      while(run.created<run.target) {
        const next=nextSearchData(run);if(!next) break;run=next.run;
        worker.postMessage({type:"search-sample",id:data.id,sample:next.sample,run});
      }
      worker.postMessage({type:"done",id:data.id});
    } else if(data.type==="generate") {
      if(!Array.isArray(data.reservedSeeds)||data.reservedSeeds.length>5000||!data.reservedSeeds.every(validSeed)) throw new Error("Danh sách seed không hợp lệ.");
      for(const batch of generateRightWellData(data.count,data.seedStart,data.reservedSeeds)) worker.postMessage({type:"generated",id:data.id,...batch});
      worker.postMessage({type:"done",id:data.id});
    } else if(data.type==="train") {
      const samples=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:data.samples});
      let lastTeacherProgress=0;
      const teacher=data.options.distillationTemperature===undefined ? undefined : await prepareTeacherTargets(samples,progress=>{const now=performance.now();if(progress.created===0||progress.created===progress.target||now-lastTeacherProgress>=500){lastTeacherProgress=now;worker.postMessage({type:"teacher-progress",id:data.id,progress});}});
      const options=teacher ? {...data.options,teacherValuesId:teacher.id} : data.options;
      for(const checkpoint of trainLabModels(data.id,samples,options,progress=>worker.postMessage({type:"train-recovery",id:data.id,...progress}),teacher?.values)) worker.postMessage({type:"epoch",id:data.id,checkpoint});
      worker.postMessage({type:"done",id:data.id});
    } else if(data.type==="benchmark") {
      const model=parseLabModel(data.model);
      if(!Array.isArray(data.seeds)||!data.seeds.length||data.seeds.length>10||new Set(data.seeds).size!==data.seeds.length||!data.seeds.every(validSeed)||data.seeds.some(seed=>model.dataSeeds.includes(seed)||data.reservedSeeds.includes(seed))) throw new Error("Dùng 1–10 seed khác nhau, chưa dùng tạo dữ liệu hoặc validation của model.");
      if(!Number.isInteger(data.maxPieces)||data.maxPieces<10||data.maxPieces>500) throw new Error("Giới hạn đánh giá: 10–500 khối mỗi ván.");
      if(model.model.kind==="neural-placement") {
        if(!data.baseline) throw new Error("Thiếu checkpoint tuyến tính đối chiếu. Train neural sẽ tự tạo checkpoint này.");
        const baseline=parseLabModel(data.baseline);
        for(const row of compareNeural(model,baseline,data.seeds,data.maxPieces,data.search??undefined)) worker.postMessage({type:"benchmark-row",id:data.id,row});
      } else for(const seed of data.seeds) for(const policy of ["heuristic","model"] as const) {
        const {metrics}=runEpisode(seed,data.maxPieces,policy==="model" ? model.model.weights : DEFAULT_WEIGHTS,LAB_VERSION,"test",undefined,data.search??undefined,policy==="model");
        worker.postMessage({type:"benchmark-row",id:data.id,row:{policy,label:policy==="model" ? "Tuyến tính" : "Bot mốc",...metrics}});
      }
      worker.postMessage({type:"done",id:data.id});
    }
  } catch(error) {worker.postMessage({type:"error",id:data.id,message:error instanceof Error ? error.message : "Không chạy được thí nghiệm."});}
};
