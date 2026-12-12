import {it,expect,vi} from "vitest";
import {CONTEXT_INPUTS,CONTEXT_GEOMETRY,contextInput} from "./context-input";
import {wellInput,WELL_INPUTS} from "./well-input";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {observationFromState,prepareNeuralSample} from "./placement-observation";
import {createNeuralModel,neuralForward,neuralScores,parseNeuralModel} from "./neural-model";
import {trainLabModels} from "./lab-training";
import {refineLabModels} from "./refinement-run";
import * as search from "./right-well-search";

it("reconstructs the same context interactions from stored hold placements and live boards",()=>{
 const state=newEpisode(201);state.held="I";for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
 const choices=placements(state),sample=sampleFromChoice(201,state,choices,0),before=JSON.stringify(sample),observation=observationFromState(state);
 const expected=choices.map(c=>contextInput(observation,c.state.board,c.features));
 expect(prepareNeuralSample(sample,5)!.inputs).toEqual(expected);expect(CONTEXT_INPUTS).toBe(349);
 choices.forEach((c,i)=>{const prefix={indices:[] as number[],values:[] as number[]};expected[i].indices.forEach((k,j)=>{if(k<WELL_INPUTS){prefix.indices.push(k);prefix.values.push(expected[i].values[j]);}});expect(prefix).toEqual(wellInput(observation,c.state.board,c.features));expect(new Set(expected[i].indices).size).toBe(expected[i].indices.length);});
 expect(JSON.stringify(sample)).toBe(before);
});

it("can learn a different value for readiness when an I is visible, without hidden queue information",()=>{
 const state=newEpisode(201);for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";
 const observation=observationFromState(state),model=createNeuralModel(42,5),geometry=CONTEXT_GEOMETRY.indexOf(66),index=WELL_INPUTS+15*CONTEXT_GEOMETRY.length+geometry;
 model.baseWeights![index]=24;
 const withI={...observation,next:["I","O","T","S","Z"] as typeof observation.next},withoutI={...observation,next:["J","O","T","S","Z"] as typeof observation.next};
 expect(neuralForward(model,contextInput(withI,state.board,Array(10).fill(0))).value).toBe(4);
 expect(neuralForward(model,contextInput(withoutI,state.board,Array(10).fill(0))).value).toBe(0);
 const choices=placements(state),other=structuredClone(state);other.rng=1;other.queue=[...state.queue.slice(0,5),"I","I"];
 expect(neuralScores(model,state,choices)).toEqual(neuralScores(model,other,choices));
 expect(parseNeuralModel(JSON.parse(JSON.stringify(model)))).toEqual(model);
});

it("trains, imports and refines v5 standalone while preserving personal labels",()=>{
 const sample=(seed:number)=>{const state=newEpisode(seed);state.held="I";for(let y=20;y<24;y++)for(let x=0;x<9;x++)state.board[y][x]="G";const choices=placements(state);return sampleFromChoice(seed,state,choices,choices.findIndex(c=>c.features[7]===1));};
 const samples=[sample(201),sample(205)],before=JSON.stringify(samples),spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Standalone must not search");});
 try {
  const models=[...trainLabModels("context-test",samples,{kind:"neural",neuralVersion:5,epochs:1,learningRate:.001,seed:42,recoveryCount:0})],model=models.at(-1)!;
  expect(model.model.kind==="neural-placement"&&model.model.input).toBe("well-context-v5");expect(parseLabModel(JSON.parse(JSON.stringify(model)))).toEqual(model);
  const refined=[...refineLabModels("context-refine",model,samples,{population:4,generations:1,seed:42,seeds:[92001],validationSeeds:[92002],maxPieces:10},[])];
  expect(refined.length).toBeGreaterThan(0);expect(parseLabModel(refined[0])).toEqual(refined[0]);expect(spy).not.toHaveBeenCalled();expect(JSON.stringify(samples)).toBe(before);
 }finally {spy.mockRestore();}
});
