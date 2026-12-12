import type {LabSample} from "./lab-data";
import {observationForSample} from "./placement-observation";
export type TeacherValueRow={id:string;candidateIds:string[];values:number[];inputId?:string};
export type TeacherValueMap=ReadonlyMap<string,TeacherValueRow>;
export type DistillationTargets={values:TeacherValueMap;temperature:number;objective?:"probabilities"|"scores"|"margins"};

// Identity excludes the label/source so correcting a demonstration never
// requires changing the public observation or overwriting its teacher cache.
export function teacherValueInputId(sample:LabSample) {
 const text=JSON.stringify([observationForSample(sample),sample.candidates.map(c=>[c.id,c.features,c.actions])]);let hash=2166136261;
 for(const char of text)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
 return hash.toString(16).padStart(8,"0");
}
function matchedTeacherRow(sample:LabSample,targets?:DistillationTargets) {
 if(!targets||sample.source!=="search")return undefined;
 if(!Number.isFinite(targets.temperature)||targets.temperature<.25||targets.temperature>16)throw new Error("Invalid teacher temperature.");
 const row=targets.values.get(sample.id);if(!row)return undefined;
 if(row.values.length!==sample.candidates.length||row.candidateIds.length!==sample.candidates.length||!row.values.every(v=>Number.isFinite(v)&&Math.abs(v)<=1000000)||row.candidateIds.some((id,i)=>id!==sample.candidates[i].id)||(row.inputId!==undefined&&row.inputId!==teacherValueInputId(sample)))throw new Error("Teacher values do not match the recorded public decision.");
 return row;
}
export function teacherProbabilities(sample:LabSample,targets?:DistillationTargets) {
 if(targets?.objective==="scores"||targets?.objective==="margins")return undefined;
 const row=matchedTeacherRow(sample,targets);if(!row||!targets)return undefined;
 const top=Math.max(...row.values),probabilities=row.values.map(v=>Math.exp((v-top)/targets.temperature)),sum=probabilities.reduce((n,v)=>n+v,0);
 return probabilities.map(v=>v/sum);
}
export function teacherScoreTargets(sample:LabSample,targets?:DistillationTargets) {
 if(targets?.objective!=="scores")return undefined;
 const row=matchedTeacherRow(sample,targets);if(!row||!targets)return undefined;
 return row.values.map(v=>Math.max(-200,Math.min(200,v))/targets.temperature);
}
export function teacherMarginTargets(sample:LabSample,targets?:DistillationTargets) {
 if(targets?.objective!=="margins")return undefined;
 const row=matchedTeacherRow(sample,targets);if(!row||!targets)return undefined;
 return row.values.map(v=>Math.max(-200,Math.min(200,v))/targets.temperature);
}
