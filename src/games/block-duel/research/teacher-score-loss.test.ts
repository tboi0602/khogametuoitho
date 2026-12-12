import {it,expect} from "vitest";
import {teacherScoreLoss,teacherScoreDeltas} from "./teacher-score-loss";
import {teacherProbabilities,teacherScoreTargets,teacherValueInputId} from "./distillation-targets";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,parseLabModel,type LabSample} from "./lab-data";
import {prepareNeuralData,evaluateNeuralTargetLoss} from "./neural-training";
import {trainLabModels} from "./lab-training";

it("retains cost differences for bad moves and matches Huber finite differences",()=>{
 const scores=[-20,-1,.2],targets=[-40,-.8,2],d=teacherScoreDeltas(scores,targets),h=1e-5;
 scores.forEach((_,i)=>{const a=[...scores],b=[...scores];a[i]+=h;b[i]-=h;expect(d[i]).toBeCloseTo((teacherScoreLoss(a,targets)-teacherScoreLoss(b,targets))/(2*h),7);});
 expect(teacherScoreLoss([-10,-20],[0,0])).toBeGreaterThan(teacherScoreLoss([-10,-10],[0,0]));expect(()=>teacherScoreDeltas([1],[])).toThrow();
});

it("uses clipped score targets only for search and preserves every demonstration label",()=>{
 const state=newEpisode(201),choices=placements(state).slice(0,3),sample={...sampleFromChoice(201,state,choices,0),source:"search" as const},before=JSON.stringify(sample),row={id:sample.id,candidateIds:choices.map(c=>c.id),values:[-100000,-40,10],inputId:teacherValueInputId(sample)},teacher={values:new Map([[sample.id,row]]),temperature:2,objective:"scores" as const};
 expect(teacherScoreTargets(sample,teacher)).toEqual([-100,-20,5]);expect(teacherProbabilities(sample,teacher)).toBeUndefined();
 for(const source of ["human","played","correction"] as const)expect(teacherScoreTargets({...sample,source},teacher)).toBeUndefined();
 expect(prepareNeuralData([sample],4,teacher).prepared[0].teacherScores).toEqual([-100,-20,5]);expect(JSON.stringify(sample)).toBe(before);
});

it("fits paired score-regression students while retaining raw hard-label diagnostics and import metadata",()=>{
 const samples:LabSample[]=[201,202,205].map(seed=>{const state=newEpisode(seed),all=placements(state);return {...sampleFromChoice(seed,state,[all[0],all.find(c=>c.actions[0]==="hold")!],0),source:"search"};}),before=JSON.stringify(samples);
 const values=new Map(samples.map(s=>[s.id,{id:s.id,candidateIds:s.candidates.map(c=>c.id),values:[-10,-2],inputId:teacherValueInputId(s)}])),teacher={values,temperature:2,objective:"scores" as const};
 const models=[...trainLabModels("score-test",samples,{kind:"neural",neuralVersion:4,epochs:3,learningRate:.003,seed:42,recoveryCount:0,residualLimit:4,rankerConditioning:"train-rms",distillationTemperature:2,distillationObjective:"scores"},undefined,values)],neural=models.filter(m=>m.model.kind==="neural-placement"),prepared=prepareNeuralData(samples,4,teacher).prepared;
 expect(models.every(m=>m.training?.teacherValueCount===3&&m.training.distillationObjective==="scores")).toBe(true);
 expect(evaluateNeuralTargetLoss(prepared,neural.at(-1)!.model as import("./neural-model").NeuralModel)).toBeLessThan(3);
 expect(parseLabModel(JSON.parse(JSON.stringify(neural.at(-1)!)))).toEqual(neural.at(-1));expect(JSON.stringify(samples)).toBe(before);
 expect(()=>parseLabModel({...neural[0],training:{...neural[0].training,distillationTemperature:undefined}})).toThrow();
});
