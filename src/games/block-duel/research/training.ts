import {safetyTargetLoss,safetyTargetDeltas,type SafetyTargets} from "./safety-training-targets";
import {FEATURE_NAMES} from "./environment";
import {choose,score,seededRandom,type LinearModel} from "./policy";
import type {Sample} from "./episode";
import {teacherScoreLoss,teacherScoreDeltas} from "./teacher-score-loss";
import {teacherMarginLoss,teacherMarginDeltas} from "./teacher-margin-loss";
export type ChoiceSample={candidates:ReadonlyArray<{features:readonly number[]}>;chosen:number;weight?:number;targets?:readonly number[];teacherScores?:readonly number[];teacherMargins?:readonly number[];safety?:SafetyTargets};

export function validateSamples(samples:Sample[],split:"train"|"validation",seeds:readonly number[],engineHash:string,teacherWeights?:readonly number[]) {
  const decisions=new Set<string>();
  for(const sample of samples) {
    const key=`${sample.seed}:${sample.step}`;
    if(sample.schema!==1||sample.engineHash!==engineHash||sample.source!=="heuristic"||(teacherWeights&&sample.teacherId!==JSON.stringify(teacherWeights))||sample.split!==split||!seeds.includes(sample.seed)||!Number.isSafeInteger(sample.step)||sample.step<0||decisions.has(key)||!Array.isArray(sample.candidates)||!sample.candidates.length||sample.candidates.length>152||!Number.isInteger(sample.chosen)||sample.chosen<0||sample.chosen>=sample.candidates.length) throw new Error(`Invalid/leaking/duplicate sample: ${key}`);
    decisions.add(key);
    if(!sample.candidates.every(candidate=>Array.isArray(candidate.features)&&candidate.features.length===FEATURE_NAMES.length&&candidate.features.every(value=>Number.isFinite(value)&&value>=0&&value<=1))) throw new Error("Invalid candidate features");
  }
  if(!samples.length) throw new Error(`Empty ${split} dataset`);
}
export function evaluate(samples:readonly ChoiceSample[],weights:readonly number[]) {
  let correct=0,loss=0;
  for(const sample of samples) {
    const logits=sample.candidates.map(candidate=>score(candidate.features,weights));
    const top=Math.max(...logits),sum=logits.reduce((s,x)=>s+Math.exp(x-top),0);
    loss+=Math.log(sum)+top-logits[sample.chosen];
    if(choose(sample.candidates,weights)===sample.chosen) correct++;
  }
  return {accuracy:correct/samples.length,loss:loss/samples.length};
}
export function evaluateTargetLoss(samples:readonly ChoiceSample[],weights:readonly number[]) {
 let loss=0;for(const sample of samples){const scores=sample.candidates.map(c=>score(c.features,weights));loss+=safetyTargetLoss(scores,sample.safety);if(sample.teacherMargins){loss+=teacherMarginLoss(scores,sample.teacherMargins);continue;}if(sample.teacherScores){loss+=teacherScoreLoss(scores,sample.teacherScores);continue;}const top=Math.max(...scores),expected=sample.targets ? scores.reduce((n,s,i)=>n+s*sample.targets![i],0) : scores[sample.chosen];loss+=Math.log(scores.reduce((n,s)=>n+Math.exp(s-top),0))+top-expected;}return loss/samples.length;
}
// Multinomial logistic choice over legal afterstates. The model sees only six
// public board features, never the PRNG, hidden bag or teacher's weights.
export function* trainEpochs(train:readonly ChoiceSample[],validation:readonly ChoiceSample[],options:{epochs:number;learningRate:number;seed:number}) {
  const weights=Array(FEATURE_NAMES.length).fill(0) as number[],random=seededRandom(options.seed);
  for(let epoch=1;epoch<=options.epochs;epoch++) {
    const order=Array.from({length:train.length},(_,i)=>i);
    for(let i=order.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    for(const index of order) {
      const sample=train[index],logits=sample.candidates.map(candidate=>score(candidate.features,weights));
      const safetyDeltas=safetyTargetDeltas(logits,sample.safety);
      const teacherDeltas=sample.teacherMargins ? teacherMarginDeltas(logits,sample.teacherMargins) : sample.teacherScores ? teacherScoreDeltas(logits,sample.teacherScores) : null;
      const max=Math.max(...logits),exps=logits.map(x=>Math.exp(x-max)),total=exps.reduce((a,b)=>a+b,0);
      const gradient=weights.map((_,k)=>teacherDeltas ? sample.candidates.reduce((n,c,i)=>n+teacherDeltas[i]*c.features[k],0) : sample.targets ? sample.candidates.reduce((sum,candidate,i)=>sum+(exps[i]/total-sample.targets![i])*candidate.features[k],0) : sample.candidates.reduce((sum,candidate,i)=>sum+exps[i]/total*candidate.features[k],0)-sample.candidates[sample.chosen].features[k]);
      if(safetyDeltas)for(let k=0;k<weights.length;k++)gradient[k]+=sample.candidates.reduce((n,c,i)=>n+safetyDeltas[i]*c.features[k],0);
      for(let k=0;k<weights.length;k++) weights[k]-=options.learningRate*gradient[k]*(sample.weight??1);
    }
    const fit=evaluate(train,weights),valid=evaluate(validation,weights);
    yield {row:{epoch,trainLoss:fit.loss,validationLoss:valid.loss,validationAccuracy:valid.accuracy},model:{schema:1 as const,kind:"linear-placement" as const,features:FEATURE_NAMES,weights:[...weights]}};
  }
}
export function train(training:Sample[],validation:Sample[],options:{epochs:number;learningRate:number;seed:number},onEpoch:(row:{epoch:number;trainLoss:number;validationLoss:number;validationAccuracy:number},model:LinearModel)=>void) {
  for(const {row,model} of trainEpochs(training,validation,options)) onEpoch(row,model);
}
