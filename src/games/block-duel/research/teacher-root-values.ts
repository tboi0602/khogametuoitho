import type {LabSample} from "./lab-data";
import {observationForSample} from "./placement-observation";
import {publicAfterState} from "./public-after-state";
import {searchRightWell} from "./right-well-search";

// Complete every root independently, rather than dropping alternatives in the
// first beam. Expensive teacher work is offline; the student stores no tree.
export function teacherRootValues(sample:LabSample,totalDepth:3|4=3) {
 if(totalDepth!==3&&totalDepth!==4)throw new Error("Teacher horizon must be 3 or 4 public pieces.");
 const observation=observationForSample(sample);if(!observation) throw new Error("Teacher values require public board/hold/preview context.");
 return sample.candidates.map(candidate=>{
  const state=publicAfterState(observation,candidate),reward=(candidate.features[7]===1 ? 34 : candidate.features[4]*4*1.2)-(candidate.actions[0]==="hold" ? .05 : 0);
  if(state.status==="lost") return -100000+reward;
  const continuation=searchRightWell(state,{depth:totalDepth-1,width:8});
  return reward+continuation.ranked[0].value;
 });
}
