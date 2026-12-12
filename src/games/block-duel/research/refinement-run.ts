import type {LabModel,LabSample} from "./lab-data";
import {datasetId,canonicalDatasetId} from "./lab-data";
import {runEpisode} from "./episode";
import {DEFAULT_WEIGHTS} from "./policy";
import {prepareNeuralData,evaluateNeural} from "./neural-training";
import {initialRefinement,refinementProposals,advanceRefinement,refinementFitness,refinementTrainingSeeds,validateRefinement,MAX_REFINEMENT_TRAIN_SEEDS,MAX_REFINEMENT_VALIDATION_SEEDS,type RefinementOptions} from "./policy-refinement";
export type RefinementProgress={generation:number;generations:number;candidate:number;population:number;phase:"train"|"validation"};
export function refinementSeeds(start:number,reserved:readonly number[],counts={training:4,validation:2}) {
 if(!Number.isInteger(start)||start<0||start>2147483500) throw new Error("Seed tự chơi không hợp lệ.");
 if(!Number.isInteger(counts.training)||counts.training<1||counts.training>MAX_REFINEMENT_TRAIN_SEEDS||!Number.isInteger(counts.validation)||counts.validation<1||counts.validation>MAX_REFINEMENT_VALIDATION_SEEDS)throw new Error("Chọn 1–128 seed tập và 1–40 seed chọn trọng số.");
 const total=counts.training+counts.validation,blocked=new Set(reserved),fresh:number[]=[];
 for(let s=start;fresh.length<total&&s<=2147483647;s++)if(!blocked.has(s))fresh.push(s);
 if(fresh.length<total) throw new Error("Không đủ seed mới. Hãy giảm seed bắt đầu hoặc số seed.");return {seeds:fresh.slice(0,counts.training),validationSeeds:fresh.slice(counts.training)};
}
export function* refineLabModels(id:string,base:LabModel,samples:LabSample[],options:RefinementOptions,reserved:number[],onProgress?:(progress:RefinementProgress)=>void) {
 if(base.model.kind!=="neural-placement"||!["well-ranker-v4","well-context-v5","well-after-context-v6"].includes(base.model.input)) throw new Error("Chọn model có nhánh giếng phải (v4 trở lên) đã train để tinh chỉnh.");
 validateRefinement(options,[...new Set([...reserved,...base.dataSeeds,...samples.map(s=>s.seed)])]);
 const version=base.model.input==="well-after-context-v6" ? 6 : base.model.input==="well-context-v5" ? 5 : 4,prepared=prepareNeuralData(samples,version).prepared;
 if(base.datasetCanonicalId ? canonicalDatasetId(prepared.map(s=>s.sample))!==base.datasetCanonicalId : datasetId(prepared.map(s=>s.sample))!==base.datasetId) throw new Error("Cần bộ dữ liệu đúng với checkpoint này. Nhập dataset train tương ứng hoặc train v4 mới; dữ liệu cá nhân vẫn được giữ.");
 const training=prepared.filter(s=>s.sample.split==="train"),validation=prepared.filter(s=>s.sample.split==="validation"),personal=training.filter(s=>["human","played","correction"].includes(s.sample.source));
 const loss=(model:typeof base.model)=>personal.length ? evaluateNeural(personal,model).loss : 0;
 const anchorLoss=loss(base.model);let state=initialRefinement(options),bestFitness=-Infinity,bestPolicy=base.model;
 const measure=(model:typeof base.model,seeds:number[],maxPieces=options.maxPieces)=>{
  const rows=seeds.map(seed=>runEpisode(seed,maxPieces,DEFAULT_WEIGHTS,"refinement","train",undefined,undefined,true,model).metrics),personalLoss=loss(model);
  return {fitness:refinementFitness(rows,maxPieces,personalLoss,anchorLoss,options),personalLoss};
 };
 const checkpoint=(model:typeof base.model,metrics:ReturnType<typeof measure>,generation:number):LabModel=>{
  const fit=evaluateNeural(training,model),valid=evaluateNeural(validation,model);
  return {...base,id:`${id}-policy-${generation}`,name:`Neural v${version} · tự chơi ${id.slice(-6)} · vòng ${generation}`,model,selection:undefined,metrics:{epoch:base.metrics.epoch,trainLoss:fit.loss,validationLoss:valid.loss,validationAccuracy:valid.accuracy},dataSeeds:[...new Set([...base.dataSeeds,...options.seeds,...options.validationSeeds])],refinement:{schema:1,baseId:base.id,generation,options:structuredClone(options),fitness:metrics.fitness,personalLoss:metrics.personalLoss}};
 };
 const initial=measure(base.model,options.validationSeeds,options.validationMaxPieces??options.maxPieces);bestFitness=initial.fitness;yield checkpoint(base.model,initial,0);
 for(let generation=0;generation<options.generations;generation++) {
  const proposals=refinementProposals(base.model,state,options,bestPolicy),measured=proposals.map(p=>{onProgress?.({generation:generation+1,generations:options.generations,candidate:p.index+1,population:options.population,phase:"train"});return {index:p.index,...measure(p.model,refinementTrainingSeeds(options,generation))};});
  state=advanceRefinement(state,proposals,measured);
  const top=[...measured].sort((a,b)=>b.fitness-a.fitness||a.index-b.index).slice(0,2);
  for(let i=0;i<top.length;i++) {
   onProgress?.({generation:generation+1,generations:options.generations,candidate:i+1,population:top.length,phase:"validation"});
   const model=proposals[top[i].index].model,metrics=measure(model,options.validationSeeds,options.validationMaxPieces??options.maxPieces);
   if(metrics.fitness>bestFitness) {bestFitness=metrics.fitness;bestPolicy=model;yield checkpoint(model,metrics,generation+1);}
  }
 }
}
