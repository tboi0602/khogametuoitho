import type {LabModel} from "./lab-data";
import type {NeuralModel} from "./neural-model";
import {runEpisode} from "./episode";
import {DEFAULT_WEIGHTS} from "./policy";
export type RolloutSelection={seeds:number[];maxPieces:number;pieces:number;quads:number;openWellRate:number;score:number};
export function validationRollout(model:NeuralModel,seeds:number[]):RolloutSelection {
  const maxPieces=80,selected=seeds.slice(0,2),rows=selected.map(seed=>runEpisode(seed,maxPieces,DEFAULT_WEIGHTS,"selection","validation",undefined,undefined,true,model).metrics);
  const pieces=rows.reduce((n,r)=>n+r.pieces,0),quads=rows.reduce((n,r)=>n+r.quads,0),openWellRate=rows.reduce((n,r)=>n+r.openWellRate*r.pieces,0)/Math.max(1,pieces);
  return {seeds:selected,maxPieces,pieces,quads,openWellRate,score:1000*pieces/(maxPieces*selected.length)+quads*5+openWellRate};
}
export function betterCheckpoint(next:LabModel,best:LabModel|null) {
  if(!best) return true;
  if(next.refinement&&best.refinement) return next.refinement.fitness>best.refinement.fitness;
  if(next.selection&&best.selection&&next.selection.score!==best.selection.score) return next.selection.score>best.selection.score;
  return next.metrics.validationLoss<best.metrics.validationLoss;
}
