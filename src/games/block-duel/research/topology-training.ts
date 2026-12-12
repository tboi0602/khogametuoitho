import {safetyTargetDeltas} from "./safety-training-targets";
import {trainingImportance} from "./training-importance";
import {evaluateNeuralTargetLoss,type PreparedNeuralSample} from "./neural-training";
import {createNeuralModel} from "./neural-model";
import {WELL_INPUTS} from "./well-input";
import {CONTEXT_INPUTS} from "./context-input";
import {AFTER_INPUTS} from "./after-context-input";
import {TOPOLOGY_INPUTS} from "./topology-input";
import {teacherScoreDeltas} from "./teacher-score-loss";
import {teacherMarginDeltas} from "./teacher-margin-loss";
// Full-batch Adam fits a topology skip connection to recorded choices.
// Unlike the old 10-feature SGD base, this can separate the nine-column
// foundation from the deliberately low right-hand well. No rule weights.
export function fitTopologyRanker(training:readonly PreparedNeuralSample[],validation:readonly PreparedNeuralSample[],personalWeight:number,version:3|4|5|6=3,conditioning:"none"|"train-rms"="none",correctiveWeight=1) {
  const count=version===6 ? AFTER_INPUTS : version===5 ? CONTEXT_INPUTS : version===4 ? WELL_INPUTS : TOPOLOGY_INPUTS,weights=Array<number>(count).fill(0),m=new Float64Array(count),v=new Float64Array(count);
  if(!training.length||!validation.length) throw new Error("Topology ranker needs train and validation.");
  if(!["none","train-rms"].includes(conditioning)) throw new Error("Invalid ranker conditioning.");
  // Condition only the optimizer. Inference still consumes the original public
  // features; learned coefficients are converted back before saving/evaluation.
  const scales=Array<number>(count).fill(1);
  if(conditioning==="train-rms") {
    const squares=Array<number>(count).fill(0);let examples=0;
    for(const sample of training)for(const input of sample.inputs){examples++;input.indices.forEach((k,j)=>{squares[k]+=input.values[j]**2;});}
    scales.forEach((_,k)=>{scales[k]=Math.max(.001,Math.sqrt(squares[k]/examples));});
  }
  let best=[...weights],bestLoss=Infinity;
  for(let epoch=1;epoch<=200;epoch++) {
    const gradient=new Float64Array(count);
    for(const sample of training) {
      const logits=sample.inputs.map(input=>input.indices.reduce((sum,k,j)=>sum+weights[k]*input.values[j]/scales[k],0));
      const safetyDeltas=safetyTargetDeltas(logits,sample.safety);
      const teacherDeltas=sample.teacherMargins ? teacherMarginDeltas(logits,sample.teacherMargins) : sample.teacherScores ? teacherScoreDeltas(logits,sample.teacherScores) : null;
      const max=Math.max(...logits),exps=logits.map(x=>Math.exp(x-max)),total=exps.reduce((a,b)=>a+b,0);
      const importance=trainingImportance(sample.sample,personalWeight,correctiveWeight);
      sample.inputs.forEach((input,c)=>{
        const delta=((teacherDeltas?.[c]??(exps[c]/total-(sample.targets?.[c]??(c===sample.chosen ? 1 : 0))))+(safetyDeltas?.[c]??0))*importance/training.length;
        input.indices.forEach((k,j)=>{gradient[k]+=delta*input.values[j]/scales[k];});
      });
    }
    for(let k=0;k<weights.length;k++) {
      const g=gradient[k]+.00001*weights[k];m[k]=.9*m[k]+.1*g;v[k]=.999*v[k]+.001*g*g;
      weights[k]-=.3*(m[k]/(1-.9**epoch))/(Math.sqrt(v[k]/(1-.999**epoch))+1e-8);
      if(conditioning==="train-rms")weights[k]=Math.max(-10000*scales[k],Math.min(10000*scales[k],weights[k]));
    }
    if(epoch%10===0) {
      const raw=weights.map((w,k)=>w/scales[k]),model=createNeuralModel(0,version,raw),loss=evaluateNeuralTargetLoss(validation,model);
      if(loss<bestLoss) {bestLoss=loss;best=raw;}
    }
  }
  return best;
}
