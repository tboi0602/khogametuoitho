import {safetyTrainingTargets} from "./safety-training-targets";
import {trainingImportance} from "./training-importance";
import type {LinearModel} from "./policy";
import type {NeuralModel} from "./neural-model";
import {LAB_VERSION,parseLabModel,datasetId,canonicalDatasetId,splitDataset,validSeed,type LabModel,type LabSample,type LabTrainingOptions,type EpochMetrics} from "./lab-data";
import {prepareNeuralData,trainNeuralEpochs} from "./neural-training";
import {trainEpochs,evaluateTargetLoss} from "./training";
import {teacherProbabilities,teacherScoreTargets,teacherMarginTargets,type TeacherValueMap,type DistillationTargets} from "./distillation-targets";
import {recoverySamples} from "./recovery-data";
import {fitTopologyRanker} from "./topology-training";
import {validationRollout} from "./model-selection";

export function* trainLabModels(id:string,samples:LabSample[],options:LabTrainingOptions,onRecovery?:(data:{sample:LabSample;created:number;target:number})=>void,teacherValues?:TeacherValueMap,initialLabModel?:LabModel):Generator<LabModel,void,unknown> {
  const {epochs,learningRate,seed}=options,personalWeight=options.personalWeight??1,correctiveWeight=options.correctiveWeight??1,safetyWeight=options.safetyMarginWeight??0,neural=options.kind==="neural",version=options.neuralVersion??4;
  const count=neural&&version>=2 ? options.recoveryCount??120 : 0;
  const parent=initialLabModel ? parseLabModel(initialLabModel) : undefined;
  if(Boolean(parent)!==Boolean(options.warmStartId)||parent&&(parent.id!==options.warmStartId||!neural||version<2||count!==0||parent.model.kind!=="neural-placement"))throw new Error("Warm start requires its exact neural parent, metadata and recoveryCount 0.");
  if(options.distillationTemperature!==undefined&&(!Number.isFinite(options.distillationTemperature)||options.distillationTemperature<.25||options.distillationTemperature>16))throw new Error("Invalid teacher temperature.");
  if(options.distillationTemperature!==undefined&&!teacherValues&&samples.some(s=>s.source==="search"))throw new Error("Cần điểm giáo viên tương ứng để train bằng phân phối nước đặt.");
  if(options.distillationObjective!==undefined&&(!["probabilities","scores","margins"].includes(options.distillationObjective)||options.distillationTemperature===undefined))throw new Error("Invalid teacher objective.");
  const teacher:DistillationTargets|undefined=options.distillationTemperature===undefined ? undefined : {values:teacherValues??new Map(),temperature:options.distillationTemperature,objective:options.distillationObjective};
  if(options.rankerConditioning!==undefined&&(!["none","train-rms"].includes(options.rankerConditioning)||(options.rankerConditioning==="train-rms"&&version<3))) throw new Error("Invalid ranker conditioning.");
  if(options.residualLimit!==undefined&&(version<4||![1,4,16].includes(options.residualLimit))) throw new Error("Invalid nonlinear correction bound.");
  if(!Number.isInteger(epochs)||epochs<1||epochs>200||!Number.isFinite(learningRate)||learningRate<=0||learningRate>(neural ? .02 : .5)||!validSeed(seed)||!Number.isFinite(personalWeight)||personalWeight<1||personalWeight>5||!Number.isFinite(correctiveWeight)||correctiveWeight<1||correctiveWeight>5||!Number.isFinite(safetyWeight)||safetyWeight<0||safetyWeight>2||![1,2,3,4,5,6].includes(version)||!Number.isInteger(count)||count<0||count>240||(count>0&&count<10)||samples.length+count>5000) throw new Error("Invalid training configuration or recovery budget.");
  const fitLinear=(data:LabSample[],passes:number)=>{
    const {training,validation}=splitDataset(data);
    return trainEpochs(training.map(s=>({...s,weight:trainingImportance(s,personalWeight,correctiveWeight),targets:teacherProbabilities(s,teacher),teacherScores:teacherScoreTargets(s,teacher),teacherMargins:teacherMarginTargets(s,teacher),safety:safetyTrainingTargets(s,safetyWeight)})),validation.map(s=>({...s,targets:teacherProbabilities(s,teacher),teacherScores:teacherScoreTargets(s,teacher),teacherMargins:teacherMarginTargets(s,teacher),safety:safetyTrainingTargets(s,safetyWeight)})),{epochs:passes,learningRate:.05,seed});
  };
  const fitBase=(data:LabSample[])=>{
    let best:{model:LinearModel;row:EpochMetrics}|null=null,bestLoss=Infinity;
    const validation=teacher||safetyWeight>0 ? splitDataset(data).validation.map(s=>({...s,targets:teacherProbabilities(s,teacher),teacherScores:teacherScoreTargets(s,teacher),teacherMargins:teacherMarginTargets(s,teacher),safety:safetyTrainingTargets(s,safetyWeight)})) : null;
    for(const row of fitLinear(data,30)){const loss=validation ? evaluateTargetLoss(validation,row.model.weights) : row.row.validationLoss;if(loss<bestLoss){best=row;bestLoss=loss;}}
    return best!;
  };
  let prepared=neural ? prepareNeuralData(samples,version,teacher,safetyWeight) : null,used=prepared ? prepared.prepared.map(s=>s.sample) : samples;
  splitDataset(used);
  const excluded=prepared?.excluded??0;
  if(neural&&version>=2&&count>0) {
    const initial=fitBase(used),initialWeights=version>=3 ? fitTopologyRanker(prepared!.prepared.filter(s=>s.sample.split==="train"),prepared!.prepared.filter(s=>s.sample.split==="validation"),personalWeight,version as 3|4|5|6,options.rankerConditioning,correctiveWeight) : initial.model.weights,warmOptions={...options,neuralVersion:version,epochs:3};let student:NeuralModel|null=null;
    for(const row of trainNeuralEpochs(prepared!.prepared.filter(s=>s.sample.split==="train"),prepared!.prepared.filter(s=>s.sample.split==="validation"),warmOptions,initialWeights)) student=row.model;
    if(!student) throw new Error("Student warmup did not finish.");
    const added:LabSample[]=[];
    for(const data of recoverySamples(student,`${id}-recovery`,count,[...new Set(samples.map(s=>s.seed))],seed)) {added.push(data.sample);onRecovery?.(data);}
    used=[...used,...added];prepared=prepareNeuralData(used,version,teacher,safetyWeight);
  }
  const teacherValueCount=teacher ? (prepared ? prepared.prepared.filter(s=>s.targets||s.teacherScores||s.teacherMargins).length : used.filter(s=>teacherProbabilities(s,teacher)||teacherScoreTargets(s,teacher)||teacherMarginTargets(s,teacher)).length) : undefined;
  if(teacher&&used.some(s=>s.source==="search")&&!teacherValueCount)throw new Error("Không có điểm giáo viên khớp với mẫu tìm kiếm.");
  const storedOptions={...options,...(safetyWeight>0 ? {safetyMarginVersion:2 as const} : {}),...(teacher ? {teacherValueCount} : {})};
  const {training,validation}=splitDataset(used),dataId=datasetId(used),dataSeeds=[...new Set(used.map(s=>s.seed))];
  const shell={kind:"block-duel-model" as const,version:LAB_VERSION as typeof LAB_VERSION,trainCount:training.length,validationCount:validation.length,dataSeeds,datasetId:dataId,datasetCanonicalId:canonicalDatasetId(used)};
  if(neural&&version>=2) {
    const base=fitBase(used),baselineId=`${id}-linear-base`,linearOptions={...storedOptions,kind:"linear" as const,epochs:30,learningRate:.05,recoveryCount:count};
    delete linearOptions.warmStartId;
    yield {...shell,id:baselineId,name:`Linear base ${id.slice(-6)}`,model:base.model,metrics:base.row,training:linearOptions} satisfies LabModel;
    const valSeeds=[...new Set(validation.map(s=>s.seed))],ranker=parent ? undefined : version>=3 ? fitTopologyRanker(prepared!.prepared.filter(s=>s.sample.split==="train"),prepared!.prepared.filter(s=>s.sample.split==="validation"),personalWeight,version as 3|4|5|6,options.rankerConditioning,correctiveWeight) : base.model.weights;
    for(const next of trainNeuralEpochs(prepared!.prepared.filter(s=>s.sample.split==="train"),prepared!.prepared.filter(s=>s.sample.split==="validation"),{...options,neuralVersion:version},ranker,parent?.model.kind==="neural-placement" ? parent.model : undefined)) {
      const selection=validationRollout(next.model,valSeeds);
      yield {...shell,dataSeeds:[...new Set([...dataSeeds,...(parent?.dataSeeds??[])])],id:`${id}-neural-${next.row.epoch}`,name:`Neural v${version} ${id.slice(-6)} · epoch ${next.row.epoch}`,model:next.model,metrics:next.row,training:{...storedOptions,kind:"neural" as const,neuralVersion:version,recoveryCount:count},baselineId,excludedCount:excluded,selection} satisfies LabModel;
    }
    return;
  }
  const linearOptions={...storedOptions,kind:"linear" as const,learningRate:neural ? .05 : learningRate};
  const linear=trainEpochs(training.map(s=>({...s,weight:trainingImportance(s,personalWeight,correctiveWeight),targets:teacherProbabilities(s,teacher),teacherScores:teacherScoreTargets(s,teacher),teacherMargins:teacherMarginTargets(s,teacher),safety:safetyTrainingTargets(s,safetyWeight)})),validation.map(s=>({...s,targets:teacherProbabilities(s,teacher),teacherScores:teacherScoreTargets(s,teacher),teacherMargins:teacherMarginTargets(s,teacher),safety:safetyTrainingTargets(s,safetyWeight)})),linearOptions);
  const net=prepared ? trainNeuralEpochs(prepared.prepared.filter(s=>s.sample.split==="train"),prepared.prepared.filter(s=>s.sample.split==="validation"),{...options,neuralVersion:1}) : null;
  for(let epoch=1;epoch<=epochs;epoch++) {
    const baseline=linear.next().value!;
    const linearModel:LabModel={...shell,id:`${id}-linear-${epoch}`,name:`Tuyến tính ${id.slice(-6)} · epoch ${epoch}`,model:baseline.model,metrics:baseline.row,training:linearOptions};
    yield linearModel;
    if(net) {const next=net.next().value!;yield {...linearModel,id:`${id}-neural-${epoch}`,name:`Neural ${id.slice(-6)} · epoch ${epoch}`,model:next.model,metrics:next.row,training:{...options,kind:"neural" as const},baselineId:linearModel.id,excludedCount:excluded};}
  }
}
