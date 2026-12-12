import {parseSearchDataRun,type SearchDataRun} from "../../research/search-data";
import {LAB_VERSION,parseDataset,parseLabModel,type LabModel,type LabSample} from "../../research/lab-data";
export type LabSave={samples:LabSample[];models:LabModel[];searchRun?:SearchDataRun|null};
function database():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("kgt-block-duel-ai",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("lab");
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
export async function loadLab():Promise<LabSave> {
  const db=await database();
  try {
    const saved=await new Promise<LabSave|undefined>((resolve,reject)=>{
      const request=db.transaction("lab").objectStore("lab").get("current");
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    });
    if(!saved) return {samples:[],models:[]};
    if(!Array.isArray(saved.models)||saved.models.length>200) throw new Error("Kho model không hợp lệ.");
    let searchRun:SearchDataRun|null=null;
    try {if(saved.searchRun) searchRun=parseSearchDataRun(saved.searchRun);}catch {/* A damaged cursor must not prevent restoring the dataset. */}
    return {searchRun,samples:parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:saved.samples}),models:saved.models.map(parseLabModel)};
  } finally {db.close();}
}
export async function saveLab(saved:LabSave) {
  const db=await database();
  try {await new Promise<void>((resolve,reject)=>{
    const transaction=db.transaction("lab","readwrite");transaction.objectStore("lab").put(saved,"current");
    transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error);
  });} finally {db.close();}
}
export function downloadJson(name:string,value:unknown) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:"application/json"}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function readJsonFile(file:File) {
  if(file.size>64*1024*1024) throw new Error("Tệp vượt 64 MB. Hãy chia bộ dữ liệu thành các tệp nhỏ hơn.");
  return JSON.parse(await file.text()) as unknown;
}
