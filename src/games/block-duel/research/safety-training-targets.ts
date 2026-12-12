import type {LabSample} from "./lab-data";
import {observationForSample} from "./placement-observation";
import {teacherMarginLoss,teacherMarginDeltas} from "./teacher-margin-loss";

export type SafetyTargets={values:number[];weight:number;anchor?:number};
// Training-only relative constraints. They never filter or rescore live moves.
// The expert label is always admissible; alternatives with equal/better safety
// remain free for the ordinary imitation loss to rank.
export function safetyTrainingTargets(sample:LabSample,weight:number):SafetyTargets|undefined {
 if(!weight||sample.source!=="search")return undefined;
 if(!Number.isFinite(weight)||weight<0||weight>2)throw new Error("Invalid safety margin weight.");
 const observation=observationForSample(sample),chosen=sample.candidates[sample.chosen]?.features;
 if(!observation||chosen?.length!==10||chosen[5]===1)return undefined;
 const first=[...observation.board].findIndex(c=>c!=="."),height=first<0 ? 0 : 24-Math.floor(first/10);
 const values=sample.candidates.map(c=>{
  const f=c.features;if(f.length!==10)return 0;
  const holes=Math.max(0,Math.round((f[1]-chosen[1])*240)),right=Math.max(0,Math.round((f[6]-chosen[6])*24));
  const margin=Math.max(f[5]>chosen[5] ? 20 : 0,Math.min(20,holes*8),height<=12&&chosen[6]===0 ? Math.min(12,right*4) : 0);
  return -margin;
 });
 return values.some(v=>v<0) ? {values,weight,anchor:sample.chosen} : undefined;
}
function anchoredConstraints(scores:readonly number[],target:SafetyTargets) {
 const anchor=target.anchor!;
 if(scores.length!==target.values.length||!Number.isInteger(anchor)||anchor<0||anchor>=scores.length||target.values[anchor]!==0)throw new Error("Invalid expert safety anchor.");
 return {anchor,divisor:Math.max(1,scores.length-1)};
}
export function safetyTargetLoss(scores:readonly number[],target?:SafetyTargets) {
 if(!target)return 0;
 if(target.anchor===undefined)return target.weight*teacherMarginLoss(scores,target.values);
 const {anchor,divisor}=anchoredConstraints(scores,target);let loss=0;
 target.values.forEach((v,i)=>{if(v>=0)return;const e=-v-scores[anchor]+scores[i];if(e>0)loss+=e<=1 ? .5*e*e : e-.5;});
 return target.weight*loss/divisor;
}
export function safetyTargetDeltas(scores:readonly number[],target?:SafetyTargets) {
 if(!target)return null;
 if(target.anchor===undefined)return teacherMarginDeltas(scores,target.values).map(v=>v*target.weight);
 const {anchor,divisor}=anchoredConstraints(scores,target),deltas=scores.map(()=>0);
 target.values.forEach((v,i)=>{if(v>=0)return;const e=-v-scores[anchor]+scores[i];if(e>0){const d=Math.min(1,e)*target.weight/divisor;deltas[i]+=d;deltas[anchor]-=d;}});
 return deltas;
}
