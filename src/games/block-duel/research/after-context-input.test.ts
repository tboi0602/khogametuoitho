import {it,expect,vi} from "vitest";
import {KINDS} from "../logic/pieces";
import {newEpisode,placements} from "./environment";
import {observationFromState,prepareNeuralSample} from "./placement-observation";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {createNeuralModel,neuralScores,parseNeuralModel} from "./neural-model";
import {trainLabModels} from "./lab-training";
import {refineLabModels} from "./refinement-run";
import * as search from "./right-well-search";
import {contextInput} from "./context-input";
import {wellInput,WELL_INPUTS} from "./well-input";
import {afterContextInput,AFTER_GEOMETRY,AFTER_INPUTS} from "./after-context-input";

it("lets the linear ranker distinguish J versus L after hold/place context without changing the v4 prefix",()=>{
 const state=newEpisode(202),observation={...observationFromState(state),next:["I","J","S","Z","T"] as typeof state.queue},all=placements(state).filter(c=>c.actions[0]!=="hold"),a=all.find(c=>c.state.board.some(r=>r[0]))!,b=all.find(c=>c.state.board.every(r=>!r[0]))!;
 const other={...observation,next:["I","L","S","Z","T"] as typeof state.queue};
 const index=WELL_INPUTS+(15+KINDS.indexOf("J"))*AFTER_GEOMETRY.length;
 const value=(o:typeof observation,c:typeof a)=>{const i=afterContextInput(o,c.state.board,c.features);return i.values[i.indices.indexOf(index)]??0;};
 expect(value(observation,a)-value(observation,b)).not.toBe(0);expect(value(other,a)-value(other,b)).toBe(0);
 const oldScore=(o:typeof observation,c:typeof a)=>{const i=contextInput(o,c.state.board,c.features);return i.indices.reduce((n,k,j)=>n+((k%7)-3)*i.values[j],0);};
 expect(oldScore(observation,a)-oldScore(observation,b)).toBeCloseTo(oldScore(other,a)-oldScore(other,b),12);
 const input=afterContextInput(observation,a.state.board,a.features),base=wellInput(observation,a.state.board,a.features);
 expect(input.indices.filter(k=>k<WELL_INPUTS)).toEqual(base.indices);expect(input.values.slice(0,base.values.length)).toEqual(base.values);
 expect(AFTER_INPUTS).toBe(1353);expect(input.indices.every(k=>k>=0&&k<AFTER_INPUTS)).toBe(true);
});

it("keeps unknown previews absent after empty hold instead of inventing a hidden next piece",()=>{
 const state=newEpisode(201),observation=observationFromState(state),candidate=placements(state).find(c=>c.actions[0]==="hold")!,input=afterContextInput(observation,candidate.state.board,candidate.features);
 const finalPreviewStart=WELL_INPUTS+(15+3*7)*AFTER_GEOMETRY.length;
 expect(observation.held).toBeNull();expect(input.indices.some(k=>k>=finalPreviewStart)).toBe(false);
});

it("reconstructs v6 live/stored inputs for empty hold and held I without reading a private queue",()=>{
 for(const held of [null,"I"] as const){
  const state=newEpisode(201);state.held=held;for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
  const choices=placements(state),sample=sampleFromChoice(201,state,choices,0),before=JSON.stringify(sample),model=createNeuralModel(42,6),other=structuredClone(state);
  other.rng=5;other.queue=[...state.queue.slice(0,5),"I","I","I"];
  expect(prepareNeuralSample(sample,6)!.inputs).toEqual(choices.map(c=>afterContextInput(observationFromState(state),c.state.board,c.features)));
  expect(neuralScores(model,state,choices)).toEqual(neuralScores(model,other,choices));expect(parseNeuralModel(JSON.parse(JSON.stringify(model)))).toEqual(model);expect(JSON.stringify(sample)).toBe(before);
 }
});

it("trains, imports and refines the after-context model standalone while preserving demonstrations",()=>{
 const sample=(seed:number)=>{const state=newEpisode(seed);state.held="I";for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";const choices=placements(state);return sampleFromChoice(seed,state,choices,choices.findIndex(c=>c.features[7]===1));};
 const samples=[sample(201),sample(205)],before=JSON.stringify(samples),spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Standalone must not search");});
 try{
  const model=[...trainLabModels("after-context-test",samples,{kind:"neural",neuralVersion:6,epochs:1,learningRate:.001,seed:42,recoveryCount:0,rankerConditioning:"train-rms"})].at(-1)!;
  expect(model.model.kind==="neural-placement"&&model.model.input).toBe("well-after-context-v6");expect(parseLabModel(JSON.parse(JSON.stringify(model)))).toEqual(model);
  const refined=[...refineLabModels("after-context-refine",model,samples,{population:4,generations:1,seed:42,seeds:[220001],validationSeeds:[220002],maxPieces:10},[])];
  expect(refined.length).toBeGreaterThan(0);expect(parseLabModel(refined[0])).toEqual(refined[0]);expect(spy).not.toHaveBeenCalled();expect(JSON.stringify(samples)).toBe(before);
 }finally{spy.mockRestore();}
});
