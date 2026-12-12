import type {State} from "../logic/types";
import {newEpisode,placements} from "./environment";
import {MAX_SAMPLES,sampleFromChoice,splitForSeed,validSeed,type LabSample} from "./lab-data";
import {searchRightWell,type SearchOptions} from "./right-well-search";

export type SearchDataRun={version:1;id:string;target:number;seedStart:number;seed:number;reservedSeeds:number[];options:SearchOptions;created:number;train:number;validation:number;quads:number;holds:number;state:State|null};
export function createSearchDataRun(id:string,target:number,seedStart:number,reservedSeeds:number[],options:SearchOptions):SearchDataRun {
  if(!id||id.length>100||!Number.isInteger(target)||target<10||target>MAX_SAMPLES||!validSeed(seedStart)||![3,4].includes(options.depth)||options.width!==8||reservedSeeds.length>MAX_SAMPLES||!reservedSeeds.every(validSeed)) throw new Error("Tạo 10–5.000 mẫu, seed hợp lệ, tìm trước 3 hoặc 4 khối.");
  return {version:1,id,target,seedStart,seed:seedStart,reservedSeeds:[...new Set(reservedSeeds)],options:{...options},created:0,train:0,validation:0,quads:0,holds:0,state:null};
}
export function parseSearchDataRun(raw:unknown):SearchDataRun {
  const r=raw as SearchDataRun;
  if(!r||r.version!==1||!Array.isArray(r.reservedSeeds)||!r.options) throw new Error("Không đọc được tiến độ tạo mẫu.");
  createSearchDataRun(r.id,r.target,r.seedStart,r.reservedSeeds,r.options);
  if(!validSeed(r.seed)||r.seed<r.seedStart||r.seed-r.seedStart>10001||![r.created,r.train,r.validation,r.quads,r.holds].every(x=>Number.isInteger(x)&&x>=0)||r.created>r.target||r.train+r.validation!==r.created||r.train>Math.floor(r.target*.8)||r.validation>r.target-Math.floor(r.target*.8)||r.quads>r.created||r.holds>r.created) throw new Error("Tiến độ tạo mẫu không hợp lệ.");
  const s=r.state;
  if(s&&(s.settings?.mode!=="practice"||s.settings.seed!==r.seed||!["playing","lost"].includes(s.status)||!Number.isInteger(s.pieces)||s.pieces<0||s.pieces>100||!Array.isArray(s.board)||s.board.length!==24||s.board.some(row=>!Array.isArray(row)||row.length!==10||row.some(c=>c!==null&&!"IJLOSTZG".includes(c)))||!Array.isArray(s.queue)||s.queue.length<5||s.queue.length>20||s.queue.some(k=>!"IJLOSTZ".includes(k))||!s.active||!"IJLOSTZ".includes(s.active.kind)||![s.active.x,s.active.y,s.active.rotation,s.rng,s.lines,s.pieces].every(Number.isFinite))) throw new Error("Bàn lưu trong tiến độ không hợp lệ.");
  return structuredClone(r);
}
export function nextSearchData(run:SearchDataRun):{sample:LabSample;run:SearchDataRun}|null {
  if(run.created>=run.target) return null;
  const next=structuredClone(run),trainTarget=Math.floor(next.target*.8),reserved=new Set(next.reservedSeeds);
  while(true) {
    if(!validSeed(next.seed)||next.seed-next.seedStart>10000) throw new Error("Không còn đủ seed mới. Mẫu hoàn tất vẫn được giữ.");
    const split=splitForSeed(next.seed),quota=split==="train" ? trainTarget-next.train : next.target-trainTarget-next.validation;
    if(reserved.has(next.seed)||quota<=0||next.state&&(next.state.status!=="playing"||next.state.pieces>=100)) {next.seed++;next.state=null;continue;}
    if(!next.state) next.state=newEpisode(next.seed);
    const before=next.state,options=placements(before),plan=searchRightWell(before,next.options),chosen=options.findIndex(c=>c.id===plan.choiceId);
    if(chosen<0) throw new Error("Không khớp quyết định tìm kiếm; đã giữ các mẫu trước đó.");
    const sample:LabSample={...sampleFromChoice(next.seed,before,options,chosen),source:"search",search:{runId:next.id,...next.options}};
    next.state=options[chosen].state;next.created++;next[split]++;
    if(next.state.lastClear?.lines===4) next.quads++;
    if(plan.usedHold) next.holds++;
    return {sample,run:next};
  }
}
