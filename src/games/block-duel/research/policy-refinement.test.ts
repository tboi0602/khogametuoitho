import {it,expect,vi} from "vitest";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {createNeuralModel,parseNeuralModel,neuralScores} from "./neural-model";
import {wellInput,WELL_INPUTS} from "./well-input";
import {observationFromState,prepareNeuralSample} from "./placement-observation";
import {validateRefinement,initialRefinement,refinementProposals,advanceRefinement,refinementFitness,refinementTrainingSeeds} from "./policy-refinement";
import {runEpisode} from "./episode";
import {DEFAULT_WEIGHTS} from "./policy";
import * as search from "./right-well-search";
it("encodes right-well openness, readiness and hazards identically for stored/live candidate boards",()=>{
 const state=newEpisode(201);state.held="I";for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
 const choices=placements(state),sample=sampleFromChoice(201,state,choices,0),prepared=prepareNeuralSample(sample,4)!;
 expect(prepared.inputs).toEqual(choices.map(c=>wellInput(observationFromState(state),c.state.board,c.features)));expect(WELL_INPUTS).toBe(149);
 const model=createNeuralModel(42,4);model.baseWeights![130]=5;const scores=neuralScores(model,state,choices);
 scores.forEach((v,i)=>expect(v).toBe(choices[i].state.board.every(row=>!row[9]) ? 5 : 0));expect(parseNeuralModel(model)).toEqual(model);
 const altered=structuredClone(state);altered.rng=7;altered.queue=[...state.queue.slice(0,5),"I","I"];expect(neuralScores(model,altered,choices)).toEqual(scores);
});
it("refines deterministically with disjoint seeds, elite retention and explicit survival/quad/style reward",()=>{
 const options={population:8,generations:3,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:100},base=createNeuralModel(42,4),original=JSON.stringify(base),state=initialRefinement();
 expect(()=>validateRefinement(options,[41001])).toThrow();expect(()=>validateRefinement({...options,validationSeeds:[41001]},[])).toThrow();validateRefinement(options,[]);
 const proposals=refinementProposals(base,state,options);expect(proposals).toEqual(refinementProposals(base,state,options));expect(JSON.stringify(base)).toBe(original);
 const results=proposals.map(p=>({index:p.index,fitness:p.index})),next=advanceRefinement(state,proposals,results);expect(next.champion).toEqual(proposals[7].offsets);expect(next.generation).toBe(1);expect(()=>advanceRefinement(state,proposals,results.slice(1))).toThrow();
 const score=(pieces:number,quads:number,openWellRate:number)=>refinementFitness([{pieces,quads,openWellRate}],100,1,1);expect(score(100,4,1)).toBeGreaterThan(score(100,3,1));expect(score(100,4,1)).toBeGreaterThan(score(100,4,.5));expect(score(100,4,1)).toBeGreaterThan(score(50,4,1));
});
it("keeps v4 inference independent of teacher search and preserves refinement metadata on import",()=>{
 const model=createNeuralModel(42,4),options={population:4,generations:1,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:100};
 const checkpoint={kind:"block-duel-model",version:"block-duel-placement-v1",id:"refined",name:"test",model,dataSeeds:[41001,42001],trainCount:1,validationCount:1,metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},refinement:{schema:1,baseId:"base",generation:1,options,fitness:1,personalLoss:1}};
 expect(parseLabModel(checkpoint)).toEqual(checkpoint);expect(()=>parseLabModel({...checkpoint,dataSeeds:[41001]})).toThrow();
 const spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("No search allowed");});try {expect(runEpisode(9101,10,DEFAULT_WEIGHTS,"v4","test",undefined,undefined,true,model).metrics.pieces).toBe(10);expect(spy).not.toHaveBeenCalled();}finally{spy.mockRestore();}
});

it("can put the worst episode's survival ahead of attractive quad/style averages",()=>{
 const safe=refinementFitness([{pieces:500,quads:20,openWellRate:.95},{pieces:500,quads:20,openWellRate:.95}],500,1,1,{survivalFirst:true});
 const fragile=refinementFitness([{pieces:500,quads:45,openWellRate:1},{pieces:300,quads:40,openWellRate:1}],500,1,1,{survivalFirst:true});expect(safe).toBeGreaterThan(fragile);
});

it("does not trade even one premature piece for more quads when survival-first is requested",()=>{
 const safe=refinementFitness([{pieces:500,quads:0,openWellRate:0}],500,1,1,{survivalFirst:true,wellWeight:1000,quadWeight:1000});
 const premature=refinementFitness([{pieces:499,quads:50,openWellRate:1}],500,1,1,{survivalFirst:true,wellWeight:1000,quadWeight:1000});expect(safe).toBeGreaterThan(premature);
});

it("rotates through a larger training curriculum without borrowing validation seeds",()=>{
 const seeds=Array.from({length:96},(_,i)=>70001+i),options={population:4,generations:24,seed:42,seeds,validationSeeds:[71001,71002],maxPieces:500,seedBatchSize:4};
 validateRefinement(options,[]);
 const visited=Array.from({length:24},(_,generation)=>refinementTrainingSeeds(options,generation)).flat();
 expect(visited).toEqual(seeds);expect(new Set(visited).size).toBe(96);
 expect(refinementTrainingSeeds(options,24)).toEqual(seeds.slice(0,4));
 expect(()=>validateRefinement({...options,validationSeeds:[seeds[80]]},[])).toThrow();
 expect(()=>validateRefinement(options,[seeds[95]])).toThrow();
 expect(()=>validateRefinement({...options,seeds:Array.from({length:129},(_,i)=>72001+i)},[])).toThrow();
});

it("keeps terminal-weight training proposals available when later curriculum seeds are harder",()=>{
 const base=createNeuralModel(42,4),state={...initialRefinement(),generation:5,terminalPenalty:0};
 const options={population:8,generations:24,seed:42,seeds:[73001],validationSeeds:[74001],maxPieces:500,terminalProbes:true};
 const proposals=refinementProposals(base,state,options);
 expect(proposals[0].terminalPenalty).toBe(0);expect(proposals[1].terminalPenalty).toBe(0);
 expect(proposals.slice(2).map(p=>p.terminalPenalty)).toContain(1000);
 expect(proposals.slice(2).map(p=>p.terminalPenalty)).toContain(100);
 expect(base.baseWeights![125]).toBe(0);
});

it("qualifies checkpoints on forty separate validation seeds without permitting overlap or an unbounded pool",()=>{
 const options={population:4,generations:1,seed:42,seeds:[100001,100002],validationSeeds:Array.from({length:40},(_,i)=>110001+i),maxPieces:500};
 expect(()=>validateRefinement(options,[])).not.toThrow();
 expect(()=>validateRefinement(options,[110040])).toThrow();
 expect(()=>validateRefinement({...options,validationSeeds:[...options.validationSeeds,100001]},[])).toThrow();
 expect(()=>validateRefinement({...options,validationSeeds:Array.from({length:41},(_,i)=>110001+i)},[])).toThrow();
});
