import {newEpisode,placements} from "./environment";
import {chooseModel} from "./model-decision";
import type {NeuralModel} from "./neural-model";
import {searchRightWell} from "./right-well-search";
import {sampleFromChoice,splitForSeed,type LabSample} from "./lab-data";
import {seededRandom} from "./policy";
// Search labels states visited by a frozen student. The label and the
// behavior action are intentionally distinct, and both are auditable.
export function* recoverySamples(student:NeuralModel,id:string,count:number,reservedSeeds:number[],randomSeed:number) {
  const remaining={train:Math.floor(count*.8),validation:count-Math.floor(count*.8)},reserved=new Set(reservedSeeds),random=seededRandom(randomSeed);
  if(!Number.isInteger(count)||count<10||count>240) throw new Error("Thu 10–240 mẫu khắc phục lỗi.");
  let created=0;
  for(let seed=30001;remaining.train+remaining.validation>0;seed++) {
    if(seed>40001) throw new Error("Không đủ seed mới để thu mẫu lỗi.");
    const split=splitForSeed(seed);if(reserved.has(seed)||remaining[split]<=0) continue;
    let state=newEpisode(seed);
    while(state.status==="playing"&&state.pieces<100&&remaining[split]>0) {
      const candidates=placements(state),teacher=searchRightWell(state,{depth:3,width:8}),chosen=candidates.findIndex(c=>c.id===teacher.choiceId);
      const behavior=random()<.75 ? chooseModel(student,state,candidates) : chosen;
      const sample:LabSample={...sampleFromChoice(seed,state,candidates,chosen),source:"search",search:{runId:id,depth:3,width:8,recovery:true,studentId:id,behaviorChoice:candidates[behavior].id}};
      state=candidates[behavior].state;remaining[split]--;created++;
      yield {sample,created,target:count};
    }
  }
}
