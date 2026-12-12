import type {State} from "../logic/types";
import {placements,type Placement} from "./environment";
import {sampleFromChoice,validSeed,type LabSample} from "./lab-data";

export type ReplayCorrection={seed:number;piece:number;policyId:string;before:State;candidates:Placement[];originalIndex:number};
// Cursor N displays the result of placement N. Supervision must use frame
// N-1, before that piece was placed, including when N is the top-out frame.
export function openReplayCorrection(seed:number,trace:readonly State[],decisions:readonly string[],cursor:number,policyId:string):ReplayCorrection {
  if(!validSeed(seed)||!Number.isInteger(cursor)||cursor<1||cursor>=trace.length||!policyId||policyId.length>100) throw new Error("Chọn một khối đã đặt (từ khối 1) để sửa.");
  const before=trace[cursor-1];
  if(before.status!=="playing"||before.settings.mode!=="practice"||trace[cursor].pieces!==before.pieces+1) throw new Error("Replay không có trạng thái trước lần đặt này.");
  const candidates=placements(before),originalIndex=candidates.findIndex(candidate=>candidate.id===decisions[cursor-1]);
  if(originalIndex<0) throw new Error("Không tìm thấy cách đặt gốc trong replay.");
  return {seed,piece:before.pieces+1,policyId,before:structuredClone(before),candidates,originalIndex};
}
export function correctionSample(correction:ReplayCorrection,chosen:number):LabSample {
  if(!Number.isInteger(chosen)||!correction.candidates[chosen]||chosen===correction.originalIndex) throw new Error("Hãy chọn cách đặt khác với quyết định gốc.");
  const sample=sampleFromChoice(correction.seed,correction.before,correction.candidates,chosen);
  return {...sample,source:"correction",correction:{policyId:correction.policyId,piece:correction.piece,originalChoice:correction.candidates[correction.originalIndex].id}};
}
