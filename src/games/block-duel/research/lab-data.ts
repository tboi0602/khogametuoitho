import {validateRefinement,type RefinementGrid,type RefinementOptions} from "./policy-refinement";
import type {RolloutSelection} from "./model-selection";
import type {State,Action} from "../logic/types";
import {FEATURE_NAMES,validPlacementActions,type Placement} from "./environment";
import {parseModel} from "./policy";
import {parseNeuralModel,type ResidualLimit,type NeuralVersion} from "./neural-model";
import type {PlacementModel} from "./model-decision";
import {observationFromState,parseObservation,type PlacementObservation} from "./placement-observation";
import {upgradeFeatures} from "./feature-migration";

export const LAB_VERSION="block-duel-placement-v1";
export const MAX_SAMPLES=5000;
export function appendGeneratedSamples(previous:LabSample[],incoming:LabSample[]) {
  const merged=new Map(previous.map(sample=>[sample.id,sample]));
  for(const sample of incoming) if(!merged.has(sample.id)&&merged.size<MAX_SAMPLES) merged.set(sample.id,sample);
  return [...merged.values()];
}
export type LabTrainingOptions={epochs:number;learningRate:number;seed:number;kind?:"linear"|"neural";personalWeight?:number;correctiveWeight?:number;safetyMarginWeight?:number;safetyMarginVersion?:2;neuralVersion?:NeuralVersion;recoveryCount?:number;residualLimit?:ResidualLimit;rankerConditioning?:"none"|"train-rms";distillationTemperature?:number;distillationObjective?:"probabilities"|"scores"|"margins";teacherValuesId?:string;teacherValueCount?:number;warmStartId?:string};
export type LabSample={observation?:PlacementObservation;id:string;seed:number;step:number;split:"train"|"validation";source:"human"|"assisted"|"correction"|"generated"|"played"|"search";chosen:number;candidates:Array<{id:string;features:number[];actions:Action[]}>;correction?:{policyId:string;piece:number;originalChoice:string};teacher?:"right-well";search?:{runId:string;depth:number;width:number;recovery?:boolean;studentId?:string;behaviorChoice?:string}};
export type EpochMetrics={epoch:number;trainLoss:number;validationLoss:number;validationAccuracy:number};
export type LabModel={kind:"block-duel-model";version:typeof LAB_VERSION;id:string;name:string;model:PlacementModel;baselineId?:string;refinement?:{schema:1;method?:"cem"|"reward-grid";grid?:RefinementGrid;baseId:string;generation:number;options:RefinementOptions;fitness:number;personalLoss:number};selection?:RolloutSelection;excludedCount?:number;metrics:EpochMetrics;trainCount:number;validationCount:number;dataSeeds:number[];training?:LabTrainingOptions;datasetId?:string;datasetCanonicalId?:string};
export const FEATURE_LABELS=["Tổng độ cao","Lỗ trống","Độ gồ ghề","Cột cao nhất","Hàng xóa","Top-out","Ô chặn giếng phải","Xóa 4 hàng","Giữ sẵn khối I","Dùng hold"];
export const FEATURE_SCALES=[240,240,216,24,4,1,24,1,1,1];
export function validSeed(seed:number) {return Number.isInteger(seed)&&seed>=0&&seed<=2147483647;}
export function splitForSeed(seed:number):LabSample["split"] {return seed%5===0 ? "validation" : "train";}
export function sampleFromChoice(seed:number,state:State,candidates:Placement[],chosen:number,source:"human"|"assisted"="human"):LabSample {
  if(!validSeed(seed)||!candidates[chosen]) throw new Error("Seed hoặc lựa chọn không hợp lệ.");
  return {id:`${seed}:${state.pieces}:${state.board.map(row=>row.map(cell=>cell??".").join("")).join("")}:${state.active.kind}:${state.held??"-"}:${state.queue.slice(0,5).join("")}`,
    observation:observationFromState(state),seed,step:state.pieces,split:splitForSeed(seed),source,chosen,
    candidates:candidates.map(({id,features,actions})=>({id,features:[...features],actions:[...actions]}))};
}
export function parseDataset(raw:unknown):LabSample[] {
  const file=raw as {kind?:string;version?:string;samples?:unknown[]}|null;
  if(file?.kind!=="block-duel-dataset"||file.version!==LAB_VERSION||!Array.isArray(file.samples)||file.samples.length>MAX_SAMPLES) throw new Error("Tệp dữ liệu không đúng phiên bản AI Lab hoặc vượt 5.000 mẫu.");
  const ids=new Set<string>();
  return file.samples.map(rawSample=>{
    const s=rawSample as LabSample;
    if(!s||typeof s.id!=="string"||s.id.length>400||ids.has(s.id)||!validSeed(s.seed)||!Number.isInteger(s.step)||s.step<0||s.step>10000||s.split!==splitForSeed(s.seed)||!["human","assisted","correction","generated","played","search"].includes(s.source)||!Array.isArray(s.candidates)||!s.candidates.length||s.candidates.length>152||!Number.isInteger(s.chosen)||s.chosen<0||s.chosen>=s.candidates.length) throw new Error("Mẫu không hợp lệ, bị trùng hoặc sai tập train/validation.");
    ids.add(s.id);
    const candidates=s.candidates.map(c=>{
      if(!c||typeof c.id!=="string"||c.id.length>100||!Array.isArray(c.features)||![6,8,FEATURE_NAMES.length].includes(c.features.length)||!c.features.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!Array.isArray(c.actions)||!validPlacementActions(c.actions)) throw new Error("Đặc trưng hoặc thao tác đặt khối không hợp lệ.");
      if(c.features.length<FEATURE_NAMES.length&&c.actions.includes("hold")) throw new Error("Mẫu hold phải có đủ đặc trưng hold.");
      return {id:c.id,features:upgradeFeatures(c.features,s.id,c.id),actions:[...c.actions]};
    });
    if(s.source==="generated"&&s.teacher!=="right-well") throw new Error("Mẫu tự động thiếu thông tin bot tạo nhãn.");
    if(s.source==="search"&&(!s.search||typeof s.search.runId!=="string"||!s.search.runId.length||s.search.runId.length>100||![3,4].includes(s.search.depth)||s.search.width!==8)) throw new Error("Invalid search teacher metadata");
    if(s.search?.recovery&&(s.source!=="search"||typeof s.search.studentId!=="string"||s.search.studentId.length>100||!s.candidates.some(c=>c.id===s.search?.behaviorChoice))) throw new Error("Invalid recovery provenance");
    if(s.source==="correction") {
      const c=s.correction;
      if(!c||typeof c.policyId!=="string"||!c.policyId.length||c.policyId.length>100||c.piece!==s.step+1||typeof c.originalChoice!=="string"||!candidates.some(candidate=>candidate.id===c.originalChoice)||candidates[s.chosen].id===c.originalChoice) throw new Error("Nhãn sửa replay thiếu nguồn hoặc chưa đổi cách đặt.");
    }
    return {...(s.observation ? {observation:parseObservation(s.observation)} : {}),id:s.id,seed:s.seed,step:s.step,split:s.split,source:s.source,chosen:s.chosen,candidates,...(s.source==="search" ? {search:{...s.search!}} : {}),...(s.source==="generated" ? {teacher:"right-well" as const} : {}),...(s.source==="correction" ? {correction:{...s.correction!}} : {})};
  });
}
export function parseLabModel(raw:unknown):LabModel {
  const m=raw as LabModel;
  if(!m||m.kind!=="block-duel-model"||m.version!==LAB_VERSION||typeof m.id!=="string"||m.id.length>100||typeof m.name!=="string"||m.name.length>100||!m.metrics||!Number.isInteger(m.metrics.epoch)||m.metrics.epoch<1||![m.metrics.trainLoss,m.metrics.validationLoss,m.metrics.validationAccuracy].every(Number.isFinite)||m.metrics.trainLoss<0||m.metrics.validationLoss<0||m.metrics.validationAccuracy<0||m.metrics.validationAccuracy>1||!Number.isInteger(m.trainCount)||m.trainCount<1||!Number.isInteger(m.validationCount)||m.validationCount<1||!Array.isArray(m.dataSeeds)||m.dataSeeds.length>MAX_SAMPLES||!m.dataSeeds.every(validSeed)) throw new Error("Model không hợp lệ hoặc khác phiên bản AI Lab.");
  const model=m.model?.kind==="neural-placement" ? parseNeuralModel(m.model) : parseModel(m.model);
  if(model.weights.some(weight=>Math.abs(weight)>10000)) throw new Error("Trọng số model vượt giới hạn.");
  if(m.training&&(!Number.isInteger(m.training.epochs)||m.training.epochs<1||m.training.epochs>200||!Number.isFinite(m.training.learningRate)||m.training.learningRate<=0||m.training.learningRate>.5||!validSeed(m.training.seed))) throw new Error("Cấu hình train trong model không hợp lệ.");
  if(m.baselineId!==undefined&&(typeof m.baselineId!=="string"||m.baselineId.length>100)) throw new Error("Invalid baseline ID");
  if(m.excludedCount!==undefined&&(!Number.isInteger(m.excludedCount)||m.excludedCount<0||m.excludedCount>MAX_SAMPLES)) throw new Error("Invalid excluded count");
  if(m.training?.personalWeight!==undefined&&(!Number.isFinite(m.training.personalWeight)||m.training.personalWeight<1||m.training.personalWeight>5)) throw new Error("Invalid personal sample weight");
  if(m.training?.kind!==undefined&&!["linear","neural"].includes(m.training.kind)) throw new Error("Loại model trong cấu hình train không hợp lệ.");
  if(m.training?.safetyMarginVersion!==undefined&&(m.training.safetyMarginVersion!==2||!(m.training.safetyMarginWeight!>0)))throw new Error("Invalid safety margin version");
  if(m.training?.safetyMarginWeight!==undefined&&(!Number.isFinite(m.training.safetyMarginWeight)||m.training.safetyMarginWeight<0||m.training.safetyMarginWeight>2))throw new Error("Invalid safety margin weight");
  if(m.training?.warmStartId!==undefined&&(typeof m.training.warmStartId!=="string"||!m.training.warmStartId.length||m.training.warmStartId.length>200||model.kind!=="neural-placement"))throw new Error("Invalid warm start identity");
  if(m.training?.correctiveWeight!==undefined&&(!Number.isFinite(m.training.correctiveWeight)||m.training.correctiveWeight<1||m.training.correctiveWeight>5))throw new Error("Invalid corrective weight");
  if(m.training?.neuralVersion!==undefined&&![1,2,3,4,5,6].includes(m.training.neuralVersion)) throw new Error("Invalid neural version");
  if(m.training?.rankerConditioning!==undefined&&(!["none","train-rms"].includes(m.training.rankerConditioning)||(m.training.rankerConditioning==="train-rms"&&(m.training.neuralVersion??4)<3))) throw new Error("Invalid ranker conditioning");
  if(m.training?.distillationTemperature!==undefined&&(!Number.isFinite(m.training.distillationTemperature)||m.training.distillationTemperature<.25||m.training.distillationTemperature>16))throw new Error("Invalid distillation temperature");
  if(m.training?.distillationObjective!==undefined&&(!["probabilities","scores","margins"].includes(m.training.distillationObjective)||m.training.distillationTemperature===undefined))throw new Error("Invalid teacher objective");
  if(m.training?.teacherValuesId!==undefined&&(m.training.distillationTemperature===undefined||!/^[a-f0-9]{64}$/.test(m.training.teacherValuesId)))throw new Error("Invalid teacher value identity");
  if(m.training?.teacherValueCount!==undefined&&(!Number.isInteger(m.training.teacherValueCount)||m.training.teacherValueCount<0||m.training.teacherValueCount>MAX_SAMPLES))throw new Error("Invalid teacher value coverage");
  if(m.training?.residualLimit!==undefined&&((m.training.neuralVersion??4)<4||![1,4,16].includes(m.training.residualLimit))) throw new Error("Invalid nonlinear correction bound");
  if(model.kind==="neural-placement"&&m.training?.residualLimit!==undefined&&model.residualLimit!==m.training.residualLimit) throw new Error("Nonlinear correction bound differs from training metadata");
  if(m.training?.recoveryCount!==undefined&&(!Number.isInteger(m.training.recoveryCount)||m.training.recoveryCount<0||m.training.recoveryCount>240)) throw new Error("Invalid recovery budget");
  if(m.refinement) {
    const r=m.refinement;validateRefinement(r.options,[],r.method==="reward-grid" ? 256 : 32);
    if(r.method!==undefined&&!["cem","reward-grid"].includes(r.method)) throw new Error("Invalid refinement method");
    if(r.method==="reward-grid") {const g=r.grid;if(!g||![g.wellBonuses,g.holePenalties,g.quadBonuses,...(g.readyBonuses ? [g.readyBonuses] : []),...(g.trapPenalties ? [g.trapPenalties] : []),...(g.riskPenalties ? [g.riskPenalties] : []),...(g.terminalPenalties ? [g.terminalPenalties] : [])].every(a=>Array.isArray(a)&&a.length>0&&a.length<=32&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=1000))||!g.wellBonuses.includes(g.selected?.wellBonus)||!g.holePenalties.includes(g.selected?.holePenalty)||!g.quadBonuses.includes(g.selected?.quadBonus)||(g.readyBonuses&&!g.readyBonuses.includes(g.selected?.readyBonus??0))||(g.trapPenalties&&!g.trapPenalties.includes(g.selected?.trapPenalty??0))||(g.riskPenalties&&!g.riskPenalties.includes(g.selected?.riskPenalty??0))||(g.terminalPenalties&&!g.terminalPenalties.includes(g.selected?.terminalPenalty??0))) throw new Error("Invalid reward grid provenance");}

    if(model.kind!=="neural-placement"||!["well-ranker-v4","well-context-v5","well-after-context-v6"].includes(model.input)||r.schema!==1||typeof r.baseId!=="string"||!r.baseId.length||r.baseId.length>100||!Number.isInteger(r.generation)||r.generation<0||r.generation>r.options.generations||!Number.isFinite(r.fitness)||!Number.isFinite(r.personalLoss)||r.personalLoss<0||![...r.options.seeds,...r.options.validationSeeds].every(seed=>m.dataSeeds.includes(seed))) throw new Error("Invalid policy refinement provenance");
  }
  if(m.selection){const s=m.selection;if(!Array.isArray(s.seeds)||!s.seeds.length||s.seeds.length>40||new Set(s.seeds).size!==s.seeds.length||!s.seeds.every(seed=>validSeed(seed)&&m.dataSeeds.includes(seed))||![80,500,2000].includes(s.maxPieces)||!Number.isInteger(s.pieces)||s.pieces<0||s.pieces>s.maxPieces*s.seeds.length||!Number.isInteger(s.quads)||s.quads<0||s.quads>s.pieces||!Number.isFinite(s.openWellRate)||s.openWellRate<0||s.openWellRate>1||!Number.isFinite(s.score))throw new Error("Invalid validation rollout selection");}
  if(m.datasetCanonicalId!==undefined&&(typeof m.datasetCanonicalId!=="string"||!/^[a-f0-9]{8}$/.test(m.datasetCanonicalId))) throw new Error("Invalid canonical dataset fingerprint");
  if(m.datasetId!==undefined&&(typeof m.datasetId!=="string"||!/^[a-f0-9]{8}$/.test(m.datasetId))) throw new Error("Mã bộ dữ liệu không hợp lệ.");
  return {...(m.refinement ? {refinement:structuredClone(m.refinement)} : {}),...(m.selection ? {selection:structuredClone(m.selection)} : {}),...(m.baselineId ? {baselineId:m.baselineId} : {}),...(m.excludedCount!==undefined ? {excludedCount:m.excludedCount} : {}),kind:m.kind,version:LAB_VERSION,id:m.id,name:m.name,model:{...model,weights:[...model.weights]},metrics:{...m.metrics},trainCount:m.trainCount,validationCount:m.validationCount,dataSeeds:[...new Set(m.dataSeeds)],...(m.training ? {training:{...m.training}} : {}),...(m.datasetId ? {datasetId:m.datasetId} : {}),...(m.datasetCanonicalId ? {datasetCanonicalId:m.datasetCanonicalId} : {})};
}
// Reproducibility label only, not a cryptographic authenticity check.
export function datasetId(samples:readonly LabSample[]) {
  let hash=2166136261;
  for(const char of JSON.stringify(samples)) hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
  return hash.toString(16).padStart(8,"0");
}
export function splitDataset(samples:LabSample[]) {
  const training=samples.filter(s=>s.split==="train"),validation=samples.filter(s=>s.split==="validation");
  if(!training.length||!validation.length) throw new Error("Cần mẫu ở cả hai tập. Dùng seed 101 để tạo train và seed 105 để tạo validation.");
  return {training,validation};
}

// Canonical JSON identity survives export, parser normalization and IDB reload.
// Legacy datasetId remains unchanged for old paired checkpoints.
export function canonicalDatasetId(samples:readonly LabSample[]) {
 const canonical=(value:unknown):unknown=>Array.isArray(value) ? value.map(canonical) : value&&typeof value==="object" ? Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b ? -1 : a>b ? 1 : 0).map(([k,v])=>[k,canonical(v)])) : value;
 let hash=2166136261;for(const char of JSON.stringify(canonical(samples))) hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;return hash.toString(16).padStart(8,"0");
}
