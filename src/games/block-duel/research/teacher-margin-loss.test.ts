import {it,expect,vi} from "vitest";
import {teacherMarginLoss,teacherMarginDeltas} from "./teacher-margin-loss";
import {teacherMarginTargets,teacherProbabilities,teacherValueInputId} from "./distillation-targets";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel,type LabSample} from "./lab-data";
import {prepareNeuralData,evaluateNeuralTargetLoss} from "./neural-training";
import {trainLabModels} from "./lab-training";
import {createNeuralModel} from "./neural-model";
import * as search from "./right-well-search";

it("matches finite differences, ignores state offsets and accepts any equally best teacher move",()=>{
 const scores=[-.3,.8,2.1],targets=[5,2,-8],d=teacherMarginDeltas(scores,targets),h=1e-5;
 scores.forEach((_,i)=>{const a=[...scores],b=[...scores];a[i]+=h;b[i]-=h;expect(d[i]).toBeCloseTo((teacherMarginLoss(a,targets)-teacherMarginLoss(b,targets))/(2*h),7);});
 expect(d.reduce((n,v)=>n+v,0)).toBeCloseTo(0,12);
 expect(teacherMarginLoss(scores.map(v=>v+100),targets.map(v=>v-50))).toBeCloseTo(teacherMarginLoss(scores,targets),12);
 expect(teacherMarginLoss([0,3,1],[5,5,3])).toBe(0);expect(teacherMarginDeltas([3,1,7],[-100,-100,-100])).toEqual([0,0,0]);
 expect(teacherMarginLoss([30,0],[10,-100])).toBe(0);expect(()=>teacherMarginLoss([1],[])).toThrow();
});

it("retains search-only margins without replacing human labels or changing raw samples",()=>{
 const state=newEpisode(201),choices=placements(state).slice(0,2),sample={...sampleFromChoice(201,state,choices,0),source:"search" as const},before=JSON.stringify(sample),row={id:sample.id,candidateIds:choices.map(c=>c.id),values:[-100000,-2],inputId:teacherValueInputId(sample)},teacher={values:new Map([[sample.id,row]]),temperature:2,objective:"margins" as const};
 expect(teacherMarginTargets(sample,teacher)).toEqual([-100,-1]);expect(teacherProbabilities(sample,teacher)).toBeUndefined();
 for(const source of ["human","played","correction"] as const)expect(teacherMarginTargets({...sample,source},teacher)).toBeUndefined();
 const prepared=prepareNeuralData([sample],4,teacher).prepared[0];expect(prepared.teacherMargins).toEqual([-100,-1]);expect(prepared.targets).toBeUndefined();expect(prepared.teacherScores).toBeUndefined();expect(prepared.chosen).toBe(0);expect(JSON.stringify(sample)).toBe(before);
});

it("trains paired margin rankers and imports their supervision metadata without inference search",()=>{
 const spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Standalone margin model must not search");});
 try{
 const samples:LabSample[]=[201,202,205].map(seed=>{const state=newEpisode(seed),all=placements(state);return {...sampleFromChoice(seed,state,[all[0],all.find(c=>c.actions[0]==="hold")!],0),source:"search"};}),before=JSON.stringify(samples),values=new Map(samples.map(s=>[s.id,{id:s.id,candidateIds:s.candidates.map(c=>c.id),values:[-10,-2],inputId:teacherValueInputId(s)}]));
 const teacher={values,temperature:2,objective:"margins" as const},models=[...trainLabModels("margin-test",samples,{kind:"neural",neuralVersion:4,epochs:2,learningRate:.003,seed:42,recoveryCount:0,residualLimit:1,rankerConditioning:"train-rms",distillationTemperature:2,distillationObjective:"margins"},undefined,values)],neural=models.at(-1)!;
 expect(models.every(m=>m.training?.teacherValueCount===3&&m.training.distillationObjective==="margins")).toBe(true);
 const prepared=prepareNeuralData(samples,4,teacher).prepared,initial=evaluateNeuralTargetLoss(prepared,createNeuralModel(42,4,undefined,1));
 expect(evaluateNeuralTargetLoss(prepared,neural.model as import("./neural-model").NeuralModel)).toBeLessThan(initial);
 expect(parseLabModel(JSON.parse(JSON.stringify(neural)))).toEqual(neural);expect(JSON.stringify(samples)).toBe(before);
 expect(spy).not.toHaveBeenCalled();
 }finally{spy.mockRestore();}
});
