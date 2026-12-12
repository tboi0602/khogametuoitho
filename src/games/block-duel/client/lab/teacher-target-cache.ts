import {rightWellTeacherRow,teacherNumericIdentity,RIGHT_WELL_TEACHER_PROTOCOL} from "../../research/teacher-style-targets";
import {teacherValueInputId,teacherProbabilities,type TeacherValueRow} from "../../research/distillation-targets";
import {observationForSample} from "../../research/placement-observation";
import type {LabSample} from "../../research/lab-data";

export type TeacherProgress={created:number;target:number;reused:number;cacheAvailable:boolean};
function openCache():Promise<IDBDatabase> {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open("kgt-block-duel-teacher-targets",1);
  request.onupgradeneeded=()=>request.result.createObjectStore("values");
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
function cachedRow(db:IDBDatabase,key:string):Promise<TeacherValueRow|undefined> {
 return new Promise((resolve,reject)=>{const r=db.transaction("values").objectStore("values").get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
function saveRow(db:IDBDatabase,key:string,row:TeacherValueRow):Promise<void> {
 return new Promise((resolve,reject)=>{const tx=db.transaction("values","readwrite");tx.objectStore("values").put(row,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
}
export async function prepareTeacherTargets(samples:LabSample[],progress:(p:TeacherProgress)=>void) {
 const eligible=samples.filter(s=>s.source==="search"&&observationForSample(s)&&s.candidates.every(c=>c.features.length===10));
 if(!eligible.length)throw new Error("Cần mẫu tìm kiếm có đủ bàn, hold và preview để học điểm nhiều nước.");
 const values=new Map<string,TeacherValueRow>();let db:IDBDatabase|null=null,reused=0;
 try {db=await openCache();}catch {/* Training remains possible when cache storage is unavailable. */}
 try {
  progress({created:0,target:eligible.length,reused,cacheAvailable:!!db});
  for(const sample of eligible){
   const key=`${RIGHT_WELL_TEACHER_PROTOCOL}:${sample.id}:${teacherValueInputId(sample)}`;let row:TeacherValueRow|undefined;
   if(db)try{row=await cachedRow(db,key);}catch{db.close();db=null;}
   if(row)try{if(row.id!==sample.id||row.inputId!==teacherValueInputId(sample))throw new Error("Cache không khớp quan sát.");teacherProbabilities(sample,{values:new Map([[sample.id,row]]),temperature:2});reused++;}catch{row=undefined;}
   if(!row){row=rightWellTeacherRow(sample);if(db)try{await saveRow(db,key,row);}catch{db.close();db=null;}}
   values.set(sample.id,row);progress({created:values.size,target:eligible.length,reused,cacheAvailable:!!db});
  }
 }finally{db?.close();}
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(teacherNumericIdentity(values.values())));
 const id=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
 return {values,id};
}
