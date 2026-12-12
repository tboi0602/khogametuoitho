import {safetyTrainingTargets,safetyTargetLoss,safetyTargetDeltas,type SafetyTargets} from "./safety-training-targets";
import {trainingImportance} from "./training-importance";
import {createNeuralModel,parseNeuralModel,NEURAL_HIDDEN,inputCount,neuralForward,type NeuralModel,type ResidualLimit,type NeuralVersion} from "./neural-model";
import {prepareNeuralSample} from "./placement-observation";
import {seededRandom} from "./policy";
import type {LabSample} from "./lab-data";
import {teacherProbabilities,teacherScoreTargets,teacherMarginTargets,type DistillationTargets} from "./distillation-targets";
import {teacherScoreLoss,teacherScoreDeltas} from "./teacher-score-loss";
import {teacherMarginLoss,teacherMarginDeltas} from "./teacher-margin-loss";
export type PreparedNeuralSample=NonNullable<ReturnType<typeof prepareNeuralSample>>&{targets?:number[];teacherScores?:number[];teacherMargins?:number[];safety?:SafetyTargets};
export function prepareNeuralData(samples:readonly LabSample[],version:NeuralVersion=2,teacher?:DistillationTargets,safetyWeight=0) {
  const prepared:PreparedNeuralSample[]=[];let excluded=0;
  for(const sample of samples) {const next=prepareNeuralSample(sample,version);if(next){const targets=teacherProbabilities(sample,teacher),teacherScores=teacherScoreTargets(sample,teacher),teacherMargins=teacherMarginTargets(sample,teacher),safety=safetyTrainingTargets(sample,safetyWeight);prepared.push({...next,...(targets ? {targets} : {}),...(teacherScores ? {teacherScores} : {}),...(teacherMargins ? {teacherMargins} : {}),...(safety ? {safety} : {})});}else excluded++;}
  return {prepared,excluded};
}
export function evaluateNeuralTargetLoss(samples:readonly PreparedNeuralSample[],model:NeuralModel) {
 let loss=0;
 for(const sample of samples){const scores=sample.inputs.map(i=>neuralForward(model,i).value);loss+=safetyTargetLoss(scores,sample.safety);if(sample.teacherMargins){loss+=teacherMarginLoss(scores,sample.teacherMargins);continue;}if(sample.teacherScores){loss+=teacherScoreLoss(scores,sample.teacherScores);continue;}const top=Math.max(...scores),expected=sample.targets ? scores.reduce((n,s,i)=>n+s*sample.targets![i],0) : scores[sample.chosen];loss+=Math.log(scores.reduce((n,s)=>n+Math.exp(s-top),0))+top-expected;}
 return loss/samples.length;
}
export function evaluateNeural(samples:readonly PreparedNeuralSample[],model:NeuralModel) {
  let loss=0,correct=0;
  for(const sample of samples) {
    const scores=sample.inputs.map(input=>neuralForward(model,input).value),max=Math.max(...scores);
    loss+=Math.log(scores.reduce((sum,v)=>sum+Math.exp(v-max),0))+max-scores[sample.chosen];
    if(scores.indexOf(max)===sample.chosen) correct++;
  }
  return {loss:loss/samples.length,accuracy:correct/samples.length};
}
export function* trainNeuralEpochs(training:readonly PreparedNeuralSample[],validation:readonly PreparedNeuralSample[],options:{epochs:number;learningRate:number;seed:number;personalWeight?:number;correctiveWeight?:number;neuralVersion?:NeuralVersion;residualLimit?:ResidualLimit},baseWeights?:number[],initialModel?:NeuralModel) {
  if(!training.length||!validation.length) throw new Error("Neural cần mẫu đủ bàn/hold/next ở cả train và validation.");
  const fresh=createNeuralModel(options.seed,options.neuralVersion??2,baseWeights,options.residualLimit);
  const model=initialModel ? parseNeuralModel(initialModel) : fresh;
  if(model.input!==fresh.input||model.residualLimit!==fresh.residualLimit) throw new Error("Warm start requires the same encoding and residual bound.");
  if(initialModel&&baseWeights&&JSON.stringify(baseWeights)!==JSON.stringify(model.baseWeights)) throw new Error("Warm start cannot replace the learned base weights.");
  const weights=model.weights,inputs=inputCount(model),m=new Float64Array(weights.length),v=new Float64Array(weights.length),random=seededRandom(options.seed);
  let updates=0;
  for(let epoch=1;epoch<=options.epochs;epoch++) {
    const order=Array.from({length:training.length},(_,i)=>i);
    for(let i=order.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    for(const index of order) {
      const sample=training[index],forward=sample.inputs.map(input=>neuralForward(model,input));
      const safetyDeltas=safetyTargetDeltas(forward.map(f=>f.value),sample.safety);
      const teacherDeltas=sample.teacherMargins ? teacherMarginDeltas(forward.map(f=>f.value),sample.teacherMargins) : sample.teacherScores ? teacherScoreDeltas(forward.map(f=>f.value),sample.teacherScores) : null;
      const top=Math.max(...forward.map(f=>f.value)),probabilities=forward.map(f=>Math.exp(f.value-top)),total=probabilities.reduce((a,b)=>a+b,0),gradient=new Float64Array(weights.length);
      const importance=trainingImportance(sample.sample,options.personalWeight??1,options.correctiveWeight??1);
      for(let c=0;c<sample.inputs.length;c++) {
        const input=sample.inputs[c],hidden=forward[c].hidden,delta=((teacherDeltas?.[c]??(probabilities[c]/total-(sample.targets?.[c]??(c===sample.chosen ? 1 : 0))))+(safetyDeltas?.[c]??0))*importance*forward[c].derivative;
        for(let h=0;h<NEURAL_HIDDEN;h++) {
          const output=inputs*NEURAL_HIDDEN+NEURAL_HIDDEN+h,d=delta*weights[output]*(1-hidden[h]*hidden[h]);
          gradient[output]+=delta*hidden[h];gradient[inputs*NEURAL_HIDDEN+h]+=d;
          for(let j=0;j<input.indices.length;j++) gradient[h*inputs+input.indices[j]]+=d*input.values[j];
        }
      }
      let norm=0;for(const g of gradient) norm+=g*g;
      const scale=Math.min(1,5/Math.sqrt(norm||1));updates++;
      const b1=1-.9**updates,b2=1-.999**updates;
      for(let i=0;i<weights.length;i++) {
        const g=gradient[i]*scale+weights[i]*(["topology-ranker-v3","well-ranker-v4","well-context-v5","well-after-context-v6"].includes(model.input) ? .00001 : model.input==="topology-hold-next-v2" ? .002 : .0001);m[i]=.9*m[i]+.1*g;v[i]=.999*v[i]+.001*g*g;
        weights[i]-=options.learningRate*(m[i]/b1)/(Math.sqrt(v[i]/b2)+1e-8);
      }
    }
    const train=evaluateNeural(training,model),valid=evaluateNeural(validation,model);
    if(!weights.every(Number.isFinite)||!Number.isFinite(valid.loss)) throw new Error("Neural không ổn định. Hãy giảm learning rate.");
    yield {model:{...model,weights:[...weights],...(model.baseWeights ? {baseWeights:[...model.baseWeights]} : {})},row:{epoch,trainLoss:train.loss,validationLoss:valid.loss,validationAccuracy:valid.accuracy}};
  }
}
