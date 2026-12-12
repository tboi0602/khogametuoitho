import type {NeuralModel} from "./neural-model";
import {parseNeuralModel} from "./neural-model";
import {seededRandom} from "./policy";
export const REFINEMENT_AXES=[{index:130,scale:8},{index:127,scale:6},{index:126,scale:12},{index:67,scale:12},{index:121,scale:15},{index:135,scale:15},{index:64,scale:12},{index:133,scale:12},{index:134,scale:12},{index:128,scale:2},{index:129,scale:.4},{index:66,scale:12},{index:124,scale:3},{index:139,scale:1},{index:120,scale:8},{index:123,scale:8},{index:131,scale:2},{index:132,scale:2}] as const;
export const EXTENDED_REFINEMENT_AXES=[...REFINEMENT_AXES,...Array.from({length:10},(_,i)=>({index:20+i,scale:100})),{index:65,scale:8},{index:68,scale:15},{index:69,scale:15},{index:136,scale:8},{index:137,scale:8},{index:138,scale:8},{index:140,scale:8},...Array.from({length:8},(_,i)=>({index:141+i,scale:8}))];
export function refinementAxes(mode?:"legacy"|"extended") {return mode==="extended" ? EXTENDED_REFINEMENT_AXES : REFINEMENT_AXES;}
export type RefinementOptions={population:number;generations:number;seed:number;seeds:number[];validationSeeds:number[];maxPieces:number;wellWeight?:number;quadWeight?:number;seedBatchSize?:number;coordinateMutations?:boolean;structuredProbes?:boolean;validationMaxPieces?:number;survivalFirst?:boolean;terminalProbes?:boolean;geometryAxes?:"legacy"|"extended";replaySeeds?:number[];replayPerBatch?:number;validationAnchor?:boolean};
export type RefinementState={generation:number;mean:number[];deviation:number[];champion:number[];bestFitness:number;terminalPenalty?:number;geometryAxes?:"extended"};
export type RefinementMeasurement={index:number;fitness:number};
// A larger rotating training pool prevents repeatedly fitting the same few
// opening sequences. Each generation still evaluates a bounded seed batch.
export const MAX_REFINEMENT_TRAIN_SEEDS=128;
export const MAX_REFINEMENT_VALIDATION_SEEDS=40;
export function validateRefinement(options:RefinementOptions,reserved:number[],maxPopulation=32) {
 const all=[...options.seeds,...options.validationSeeds];
 if(options.validationAnchor!==undefined&&typeof options.validationAnchor!=="boolean")throw new Error("Invalid validation anchor option.");
 if(options.geometryAxes!==undefined&&!["legacy","extended"].includes(options.geometryAxes))throw new Error("Invalid refinement geometry axes.");
 if(options.geometryAxes==="extended"&&options.structuredProbes)throw new Error("Extended geometry requires sampled or coordinate proposals.");
 if(options.terminalProbes!==undefined&&typeof options.terminalProbes!=="boolean") throw new Error("Invalid terminal probe option.");
 if(options.survivalFirst!==undefined&&typeof options.survivalFirst!=="boolean") throw new Error("Invalid survival objective.");
 if(options.structuredProbes!==undefined&&typeof options.structuredProbes!=="boolean") throw new Error("Invalid structured probe option.");
 if(options.validationMaxPieces!==undefined&&(!Number.isInteger(options.validationMaxPieces)||options.validationMaxPieces<10||options.validationMaxPieces>2000)) throw new Error("Invalid validation rollout budget.");
 if(options.coordinateMutations!==undefined&&typeof options.coordinateMutations!=="boolean") throw new Error("Invalid coordinate mutation option.");
 if(options.seedBatchSize!==undefined&&(!Number.isInteger(options.seedBatchSize)||options.seedBatchSize<1||options.seedBatchSize>options.seeds.length)) throw new Error("Invalid training seed batch size.");
 if(options.replaySeeds!==undefined||options.replayPerBatch!==undefined) {
  const replay=options.replaySeeds,take=options.replayPerBatch,count=options.seedBatchSize??options.seeds.length;
  if(!Array.isArray(replay)||!replay.length||new Set(replay).size!==replay.length||replay.some(s=>!options.seeds.includes(s))||take===undefined||!Number.isInteger(take)||take<1||take>Math.min(count,replay.length)||count-take>options.seeds.length-replay.length)throw new Error("Invalid hard-seed replay budget or training membership.");
 }
 if([options.wellWeight??100,options.quadWeight??100].some(w=>!Number.isFinite(w)||w<1||w>1000)) throw new Error("Invalid refinement reward weights.");
 if(!Number.isInteger(options.population)||options.population<4||options.population>maxPopulation||!Number.isInteger(options.generations)||options.generations<1||options.generations>100||!Number.isInteger(options.seed)||options.seed<0||options.seed>2147483647||!options.seeds.length||options.seeds.length>MAX_REFINEMENT_TRAIN_SEEDS||!options.validationSeeds.length||options.validationSeeds.length>MAX_REFINEMENT_VALIDATION_SEEDS||new Set(all).size!==all.length||!all.every(s=>Number.isInteger(s)&&s>=0&&s<=2147483647)||all.some(s=>reserved.includes(s))||!Number.isInteger(options.maxPieces)||options.maxPieces<10||options.maxPieces>2000) throw new Error("Refinement needs disjoint fresh training/validation seeds and a bounded budget.");
}
export function initialRefinement(options:Pick<RefinementOptions,"geometryAxes">={}):RefinementState {const axes=refinementAxes(options.geometryAxes);return {generation:0,mean:axes.map(()=>0),deviation:axes.map(a=>a.scale),champion:axes.map(()=>0),bestFitness:-1e30,...(options.geometryAxes==="extended" ? {geometryAxes:"extended" as const} : {})};}
export function refinementModel(base:NeuralModel,offsets:readonly number[],terminalPenalty=0,geometryAxes?:RefinementOptions["geometryAxes"]) {
 const axes=refinementAxes(geometryAxes);
 if(!["well-ranker-v4","well-context-v5","well-after-context-v6"].includes(base.input)||offsets.length!==axes.length||!offsets.every(Number.isFinite)||!Number.isFinite(terminalPenalty)||terminalPenalty<0||terminalPenalty>1000) throw new Error("Refinement requires a learned well ranker.");
 const model=structuredClone(base);model.baseWeights![125]-=terminalPenalty;axes.forEach((axis,i)=>{model.baseWeights![axis.index]+=offsets[i];});return parseNeuralModel(model);
}
// Optional training strategy: preserve the best selection-pool policy as the
// coordinate-mutation origin. The fitted population mean remains available.
export function refinementAnchorState(state:RefinementState,base:NeuralModel,winner:NeuralModel,options:RefinementOptions):RefinementState {
 if(!options.validationAnchor)return state;
 if(!base.baseWeights||!winner.baseWeights||base.input!==winner.input||base.hidden!==winner.hidden||base.residualLimit!==winner.residualLimit||base.weights.length!==winner.weights.length||base.weights.some((w,i)=>w!==winner.weights[i]))throw new Error("Validation anchor must retain the neural body and encoding.");
 const offsets=refinementAxes(options.geometryAxes).map(a=>winner.baseWeights![a.index]-base.baseWeights![a.index]),terminalPenalty=base.baseWeights[125]-winner.baseWeights[125],reconstructed=refinementModel(base,offsets,terminalPenalty,options.geometryAxes);
 if(reconstructed.baseWeights!.length!==winner.baseWeights.length||reconstructed.baseWeights!.some((w,i)=>Math.abs(w-winner.baseWeights![i])>1e-10))throw new Error("Validation anchor changed coefficients outside refinement axes.");
 return {...state,mean:[...state.mean],deviation:[...state.deviation],champion:offsets,terminalPenalty};
}
export function refinementProposals(base:NeuralModel,previous:RefinementState,options:RefinementOptions,validationWinner?:NeuralModel) {
 if(options.validationAnchor&&!validationWinner)throw new Error("Validation-anchored proposals require the selected model.");
 const state=refinementAnchorState(previous,base,validationWinner??base,options);
 const axes=refinementAxes(options.geometryAxes);
 if((state.geometryAxes??"legacy")!==(options.geometryAxes??"legacy")||state.mean.length!==axes.length||state.deviation.length!==axes.length||state.champion.length!==axes.length)throw new Error("Refinement state geometry differs from options.");
 const random=seededRandom((options.seed+state.generation*104729)>>>0);
 const normal=()=>Math.sqrt(-2*Math.log(Math.max(1e-12,random())))*Math.cos(2*Math.PI*random());
 return Array.from({length:options.population},(_,index)=>{
  const offsets=index===0 ? [...state.champion] : index===1&&state.generation>0 ? [...state.mean] : state.mean.map((m,i)=>Math.max(-1000,Math.min(1000,m+normal()*state.deviation[i])));
  if(options.coordinateMutations&&index>=2&&index<Math.floor(options.population*.7)) {
   const axis=(Math.floor((index-2)/2)+state.generation*6)%axes.length;
   offsets.splice(0,offsets.length,...state.champion);offsets[axis]+=(index%2===0 ? 1 : -1)*Math.max(state.deviation[axis],axes[axis].scale*.3);
  }
  if(options.structuredProbes&&state.generation===0&&index>0) {
   const probe=structuredRefinementOffsets()[index-1];if(probe) offsets.splice(0,offsets.length,...probe.offsets);
  }
  // Revisit this learned coefficient when the rotating curriculum introduces
  // difficult boards later, rather than discarding the probe after easy openings.
  const terminalPenalty=options.terminalProbes&&index>1 ? [state.terminalPenalty??0,100,1000][index%3] : state.terminalPenalty??0;
  return {index,offsets,terminalPenalty,model:index===0&&options.validationAnchor&&validationWinner ? parseNeuralModel(validationWinner) : refinementModel(base,offsets,terminalPenalty,options.geometryAxes)};
 });
}
export function advanceRefinement(state:RefinementState,proposals:ReturnType<typeof refinementProposals>,measured:RefinementMeasurement[]) {
 const axes=refinementAxes(state.geometryAxes);
 if(measured.length!==proposals.length||new Set(measured.map(m=>m.index)).size!==proposals.length||!measured.every(m=>Number.isFinite(m.fitness)&&proposals.some(p=>p.index===m.index))) throw new Error("Incomplete refinement generation.");
 const sorted=[...measured].sort((a,b)=>b.fitness-a.fitness||a.index-b.index),elite=sorted.slice(0,Math.max(2,Math.floor(sorted.length/4))).map(m=>proposals.find(p=>p.index===m.index)!.offsets),best=proposals.find(p=>p.index===sorted[0].index)!;
 const mean=state.mean.map((old,i)=>.3*old+.7*elite.reduce((n,e)=>n+e[i],0)/elite.length);
 const deviation=state.deviation.map((old,i)=>Math.max(axes[i].scale*.08,.3*old+.7*Math.sqrt(elite.reduce((n,e)=>n+(e[i]-mean[i])**2,0)/elite.length)));
 return {generation:state.generation+1,mean,deviation,champion:[...best.offsets],terminalPenalty:best.terminalPenalty,bestFitness:sorted[0].fitness,...(state.geometryAxes ? {geometryAxes:state.geometryAxes} : {})};
}
export type RefinementEpisode={pieces:number;quads:number;openWellRate:number};
export function refinementFitness(rows:readonly RefinementEpisode[],maxPieces:number,personalLoss:number,anchorLoss:number,objective:{wellWeight?:number;quadWeight?:number;survivalFirst?:boolean}={}) {
 if(!rows.length||maxPieces<=0||![personalLoss,anchorLoss].every(Number.isFinite)) throw new Error("Invalid refinement measurement.");
 const pieces=rows.reduce((n,r)=>n+r.pieces,0),quads=rows.reduce((n,r)=>n+r.quads,0),well=rows.reduce((n,r)=>n+r.pieces*r.openWellRate,0)/Math.max(1,pieces);
 return (objective.survivalFirst ? 1000000000*Math.min(...rows.map(r=>r.pieces))/maxPieces : 0)+10000*pieces/(rows.length*maxPieces)+(objective.quadWeight??100)*quads/rows.length+(objective.wellWeight??100)*well-2*Math.max(0,personalLoss-anchorLoss);
}

export function refinementTrainingSeeds(options:RefinementOptions,generation:number) {
 const count=options.seedBatchSize??options.seeds.length,replay=options.replaySeeds;
 if(!replay)return Array.from({length:count},(_,i)=>options.seeds[(generation*count+i)%options.seeds.length]);
 const take=options.replayPerBatch!,blocked=new Set(replay),regular=options.seeds.filter(s=>!blocked.has(s)),rest=count-take;
 return [...Array.from({length:take},(_,i)=>replay[(generation*take+i)%replay.length]),...Array.from({length:rest},(_,i)=>regular[(generation*rest+i)%regular.length])];
}

export type RefinementGrid={wellBonuses:number[];holePenalties:number[];quadBonuses:number[];readyBonuses?:number[];trapPenalties?:number[];riskPenalties?:number[];terminalPenalties?:number[];selected:{wellBonus:number;holePenalty:number;quadBonus:number;readyBonus?:number;trapPenalty?:number;riskPenalty?:number;terminalPenalty?:number}};
export const DEFAULT_REFINEMENT_GRID={wellBonuses:[0,4,8,12],holePenalties:[100,300,600],quadBonuses:[0,4]};
export function structuredRefinementOffsets(grid:Omit<RefinementGrid,"selected">=DEFAULT_REFINEMENT_GRID) {
 const result:Array<{wellBonus:number;holePenalty:number;quadBonus:number;readyBonus:number;trapPenalty:number;riskPenalty:number;terminalPenalty:number;offsets:number[]}>=[];
 for(const wellBonus of grid.wellBonuses)for(const holePenalty of grid.holePenalties)for(const quadBonus of grid.quadBonuses)for(const trapPenalty of grid.trapPenalties??[0])for(const riskPenalty of grid.riskPenalties??[0])for(const terminalPenalty of grid.terminalPenalties??[0])for(const readyBonus of grid.readyBonuses??[0]) {
  const offsets=REFINEMENT_AXES.map(()=>0);offsets[0]=wellBonus;offsets[1]=quadBonus;offsets[5]=-holePenalty;offsets[7]=-trapPenalty;offsets[8]=-riskPenalty;offsets[11]=readyBonus;
  result.push({wellBonus,holePenalty,quadBonus,readyBonus,trapPenalty,riskPenalty,terminalPenalty,offsets});
 }
 return result;
}
