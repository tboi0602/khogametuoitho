import {FEATURE_NAMES} from "./environment";

export type LinearModel={schema:1;kind:"linear-placement";features:typeof FEATURE_NAMES;weights:number[]};
export const DEFAULT_WEIGHTS=[-.5,-8,-.2,-.5,1,-20,0,0,0,0];
export const RIGHT_WELL_WEIGHTS=[-.5,-8,-.2,-.5,.08,-20,-4,3,.1,-.01];
export function score(features:readonly number[],weights:readonly number[]) {
  return features.reduce((sum,value,index)=>sum+value*(weights[index]??0),0);
}
export function choose(candidates:readonly {features:readonly number[]}[],weights:readonly number[]) {
  if(!candidates.length) throw new Error("No legal placements");
  let best=0;
  for(let i=1;i<candidates.length;i++) if(score(candidates[i].features,weights)>score(candidates[best].features,weights)) best=i;
  return best;
}
export function seededRandom(seed:number) {
  let current=seed>>>0;
  return ()=>{current=(Math.imul(current,1664525)+1013904223)>>>0;return current/4294967296;};
}
export function parseModel(raw:unknown,expectedEngineHash?:string):LinearModel {
  const value=raw as Partial<LinearModel>|null;
  const count=Array.isArray(value?.features) ? value.features.length : 0;
  if(value?.schema!==1||value.kind!=="linear-placement"||![6,8,FEATURE_NAMES.length].includes(count)||JSON.stringify(value.features)!==JSON.stringify(FEATURE_NAMES.slice(0,count))||!Array.isArray(value.weights)||value.weights.length!==count||!value.weights.every(Number.isFinite)) throw new Error("Invalid model or feature schema");
  if(expectedEngineHash&&(raw as {engineHash?:string}).engineHash!==expectedEngineHash) throw new Error("Model engine version mismatch");
  return {...value,features:FEATURE_NAMES,weights:[...value.weights,...Array(FEATURE_NAMES.length-count).fill(0)]} as LinearModel;
}
