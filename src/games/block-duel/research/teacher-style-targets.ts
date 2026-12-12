import type {LabSample} from "./lab-data";
import {teacherRootValues} from "./teacher-root-values";
import {teacherValueInputId,type TeacherValueRow} from "./distillation-targets";

// This is an offline teacher objective. No player inference imports this module.
export const RIGHT_WELL_TEACHER_PROTOCOL="complete-root-d3-w8-public5-root-right8-hole10-v1";
export function rightWellTeacherRow(sample:LabSample,rootValues=teacherRootValues(sample)):TeacherValueRow {
 if(rootValues.length!==sample.candidates.length||!rootValues.every(Number.isFinite))throw new Error("Điểm tìm kiếm không khớp mẫu.");
 return {id:sample.id,inputId:teacherValueInputId(sample),candidateIds:sample.candidates.map(c=>c.id),values:rootValues.map((q,i)=>{
  const f=sample.candidates[i].features;if(f.length!==10)throw new Error("Mẫu thiếu đặc trưng giếng phải.");
  return q-8*24*f[6]-10*240*f[1];
 })};
}
export function teacherNumericIdentity(rows:Iterable<TeacherValueRow>) {
 return JSON.stringify([...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(r=>[r.id,r.candidateIds,r.values]));
}
