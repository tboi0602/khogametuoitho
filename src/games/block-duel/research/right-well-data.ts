import {newEpisode,placements} from "./environment";
import {choose,RIGHT_WELL_WEIGHTS} from "./policy";
import {sampleFromChoice,splitForSeed,validSeed,type LabSample} from "./lab-data";

export function* generateRightWellData(count:number,seedStart:number,reservedSeeds:readonly number[]) {
  if(!Number.isInteger(count)||count<50||count>5000||!validSeed(seedStart)) throw new Error("Tạo 50–5.000 mẫu, seed bắt đầu phải hợp lệ.");
  const remaining={train:Math.floor(count*.8),validation:count-Math.floor(count*.8)};
  const reserved=new Set(reservedSeeds);let batch:LabSample[]=[],quads=0,created=0;
  for(let seed=seedStart;remaining.train+remaining.validation>0;seed++) {
    if(!validSeed(seed)||seed-seedStart>10000) throw new Error("Không còn đủ seed mới trong phạm vi tạo dữ liệu.");
    const split=splitForSeed(seed);
    if(reserved.has(seed)||remaining[split]===0) continue;
    let state=newEpisode(seed);
    for(let step=0;step<100&&state.status==="playing"&&remaining[split]>0;step++) {
      const candidates=placements(state),chosen=choose(candidates,RIGHT_WELL_WEIGHTS);
      batch.push({...sampleFromChoice(seed,state,candidates,chosen),source:"generated",teacher:"right-well"});
      state=candidates[chosen].state;remaining[split]--;created++;
      if(state.lastClear?.lines===4) quads++;
      if(batch.length===25) {yield {samples:batch,created,quads,seed};batch=[];}
    }
  }
  if(batch.length) yield {samples:batch,created,quads,seed:batch.at(-1)!.seed};
}
