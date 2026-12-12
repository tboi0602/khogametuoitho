import {wellInput} from "./well-input";
import {contextInput} from "./context-input";
import {afterContextInput} from "./after-context-input";
import {topologyInput} from "./topology-input";
import {KINDS,type Kind} from "../logic/pieces";
import type {State} from "../logic/types";
import type {LabSample} from "./lab-data";
export type PlacementObservation={board:string;current:Kind;held:Kind|null;next:Kind[]};
export const NEURAL_INPUTS=300;
export type SparseInput={indices:number[];values:number[]};
export function observationFromState(state:State):PlacementObservation {
  return {board:state.board.flat().map(c=>c??".").join(""),current:state.active.kind,held:state.held,next:state.queue.slice(0,5)};
}
export function parseObservation(raw:unknown):PlacementObservation {
  const o=raw as PlacementObservation;
  if(!o||typeof o.board!=="string"||!/^[IJLOSTZG.]{240}$/.test(o.board)||!KINDS.includes(o.current)||(o.held!==null&&!KINDS.includes(o.held))||!Array.isArray(o.next)||o.next.length!==5||!o.next.every(k=>KINDS.includes(k))) throw new Error("Thiếu bàn hoặc khối công khai để dùng neural.");
  return {board:o.board,current:o.current,held:o.held,next:[...o.next]};
}
export function observationForSample(sample:LabSample):PlacementObservation|null {
  try {
    if(sample.observation) return parseObservation(sample.observation);
    const parts=sample.id.split(":");
    if(parts.length!==6) return null;
    return parseObservation({board:parts[2],current:parts[3],held:parts[4]==="-" ? null : parts[4],next:parts[5].split("")});
  } catch {return null;}
}
// Exact replay of the recorded landing cells and line removal, with no RNG.
export function candidateBoard(observation:PlacementObservation,id:string) {
  const parts=id.split("|"),held=parts.length===3&&parts[0]==="hold";
  const expected=held ? observation.held??observation.next[0] : observation.current;
  if((parts.length!==1&&!held)||(held&&parts[1]!==expected)) throw new Error("Không khớp khối đặt trong mẫu.");
  const points=parts.at(-1)!.split(";").map(p=>p.split(",").map(Number));
  const board=Array.from({length:24},(_,y)=>Array.from({length:10},(_,x)=>observation.board[y*10+x]!=="."));
  if(points.length!==4||new Set(points.map(p=>p.join(","))).size!==4||points.some(p=>p.length!==2||!p.every(Number.isInteger)||p[0]<0||p[0]>=10||p[1]<0||p[1]>=24||board[p[1]][p[0]])) throw new Error("Không khôi phục chính xác bàn sau cách đặt.");
  for(const [x,y] of points) board[y][x]=true;
  const remaining=board.filter(row=>!row.every(Boolean));
  return [...Array.from({length:24-remaining.length},()=>Array<boolean>(10).fill(false)),...remaining];
}
export function neuralInput(observation:PlacementObservation,board:readonly (readonly unknown[])[],features:readonly number[]):SparseInput {
  if(features.length!==10) throw new Error("Neural cần đủ 10 đặc trưng.");
  const indices:number[]=[],values:number[]=[];
  const add=(i:number,v:number)=>{if(v!==0) {indices.push(i);values.push(v);}};
  for(let y=0;y<24;y++) for(let x=0;x<10;x++) if(board[y][x]) add(y*10+x,1);
  add(240+KINDS.indexOf(observation.current),1);add(247+(observation.held===null ? 7 : KINDS.indexOf(observation.held)),1);
  observation.next.forEach((k,i)=>add(255+i*7+KINDS.indexOf(k),1));
  features.forEach((v,i)=>add(290+i,v));
  return {indices,values};
}
export function prepareNeuralSample(sample:LabSample,version:1|2|3|4|5|6=1) {
  const observation=observationForSample(sample);if(!observation) return null;
  try {return {sample,chosen:sample.chosen,inputs:sample.candidates.map(c=>(version===6 ? afterContextInput : version===5 ? contextInput : version===4 ? wellInput : version>=2 ? topologyInput : neuralInput)(observation,candidateBoard(observation,c.id),c.features))};} catch {return null;}
}
