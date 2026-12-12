import {it,expect,vi} from "vitest";
import {safetyTrainingTargets,safetyTargetLoss,safetyTargetDeltas} from "./safety-training-targets";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel,type LabSample} from "./lab-data";
import {prepareNeuralData,evaluateNeuralTargetLoss} from "./neural-training";
import {createNeuralModel} from "./neural-model";
import {trainLabModels} from "./lab-training";
import * as search from "./right-well-search";

it("anchors safety to the expert rather than boosting a different safe but wrong move",()=>{
 const target={values:[0,0,-8],weight:1,anchor:0},scores=[0,100,2];
 expect(safetyTargetLoss(scores,target)).toBeGreaterThan(0);
 const deltas=safetyTargetDeltas(scores,target)!;
 expect(deltas[0]).toBeLessThan(0);expect(deltas[1]).toBe(0);expect(deltas[2]).toBeGreaterThan(0);
 const h=1e-5;
 scores.forEach((_,i)=>{const a=[...scores],b=[...scores];a[i]+=h;b[i]-=h;expect(deltas[i]).toBeCloseTo((safetyTargetLoss(a,target)-safetyTargetLoss(b,target))/(2*h),7);});
 expect(()=>safetyTargetLoss(scores,{...target,anchor:3})).toThrow(/anchor/);
});

it("adds training-only margins against extra holes/losses and low-stack well blockage without changing labels",()=>{
 const state=newEpisode(201),all=placements(state),sample:LabSample={...sampleFromChoice(201,state,all,0),source:"search"};
 const clean=Array<number>(10).fill(0),hole=[...clean],right=[...clean],lost=[...clean];hole[1]=1/240;right[6]=1/24;lost[5]=1;
 sample.candidates=sample.candidates.slice(0,4).map((c,i)=>({...c,features:[clean,hole,right,lost][i]}));const before=JSON.stringify(sample),target=safetyTrainingTargets(sample,1)!;
 expect(target.values).toEqual([-0,-8,-4,-20]);expect(sample.chosen).toBe(0);
 for(const source of ["human","played","correction"] as const)expect(safetyTrainingTargets({...sample,source},1)).toBeUndefined();
 const high={...sample,observation:{...sample.observation!,board:"G"+".".repeat(239)}};expect(safetyTrainingTargets(high,1)!.values[2]).toBe(-0);
 const scores=[0,1,2,3],h=1e-5,d=safetyTargetDeltas(scores,target)!;scores.forEach((_,i)=>{const a=[...scores],b=[...scores];a[i]+=h;b[i]-=h;expect(d[i]).toBeCloseTo((safetyTargetLoss(a,target)-safetyTargetLoss(b,target))/(2*h),7);});
 expect(JSON.stringify(sample)).toBe(before);expect(safetyTrainingTargets(sample,0)).toBeUndefined();
});

it("learns with corrective weights and auxiliary margins while keeping standalone playback and raw data intact",()=>{
 const samples:LabSample[]=[201,202,205].map(seed=>{const state=newEpisode(seed),all=placements(state),chosen=all.findIndex(c=>c.features[1]===0&&c.features[6]===0&&c.features[5]===0);return {...sampleFromChoice(seed,state,all,Math.max(0,chosen)),source:"search",search:{runId:"safety-fixture",depth:4,width:8,recovery:true,studentId:"fixture",behaviorChoice:all[Math.max(0,chosen)].id}};}),before=JSON.stringify(samples);
 const spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Standalone must not search");});
 try{
  const options={kind:"neural" as const,neuralVersion:4 as const,epochs:2,learningRate:.003,seed:42,recoveryCount:0,residualLimit:1 as const,rankerConditioning:"train-rms" as const,personalWeight:5,correctiveWeight:3,safetyMarginWeight:1},models=[...trainLabModels("safety-test",samples,options)],neural=models.at(-1)!,prepared=prepareNeuralData(samples,4,undefined,1).prepared;
  expect(models.every(m=>m.training?.correctiveWeight===3&&m.training.safetyMarginWeight===1)).toBe(true);
  expect(models.every(m=>m.training?.safetyMarginVersion===2)).toBe(true);
  expect(evaluateNeuralTargetLoss(prepared,neural.model as import("./neural-model").NeuralModel)).toBeLessThan(evaluateNeuralTargetLoss(prepared,createNeuralModel(42,4,undefined,1)));
  expect(parseLabModel(JSON.parse(JSON.stringify(neural)))).toEqual(neural);expect(()=>parseLabModel({...neural,training:{...neural.training,safetyMarginWeight:3}})).toThrow();
  expect(spy).not.toHaveBeenCalled();expect(JSON.stringify(samples)).toBe(before);
 }finally{spy.mockRestore();}
});
