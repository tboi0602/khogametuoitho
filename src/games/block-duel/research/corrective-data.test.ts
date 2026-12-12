import {it,expect} from "vitest";
import {correctiveEpisode,type CorrectiveOptions} from "./corrective-data";
import {FEATURE_NAMES} from "./environment";
import {LAB_VERSION,parseDataset,type LabModel} from "./lab-data";
import {rightWellValue} from "./right-well-search";

const student:LabModel={kind:"block-duel-model",version:LAB_VERSION,id:"fixture-student",name:"Fixture",model:{schema:1,kind:"linear-placement",features:FEATURE_NAMES,weights:[0,0,0,0,0,0,1000,0,0,0]},metrics:{epoch:1,trainLoss:1,validationLoss:1,validationAccuracy:0},trainCount:1,validationCount:1,dataSeeds:[201,205]};
const options:CorrectiveOptions={runId:"corrective-fixture",seed:101,maxPieces:10,perSeed:3,recordEvery:1,interventionRate:0,search:{depth:4,width:8},style:{rightCellCost:8,holeCost:5,riskAware:true}};
const safeTeacher:Parameters<typeof correctiveEpisode>[2]=(_state,choices)=>[...choices].sort((a,b)=>(a.features[6]*100+a.features[1]*100+a.features[3])-(b.features[6]*100+b.features[1]*100+b.features[3]))[0].id;

it("checks and corrects every dangerous student decision while preserving frozen student data",()=>{
 let checks=0;const before=JSON.stringify(student),run=correctiveEpisode(student,options,(state,choices)=>{checks++;return safeTeacher!(state,choices);});
 expect(run.metrics.pieces).toBe(10);expect(run.metrics.checkedEveryDecision).toBe(true);expect(run.metrics.criticalInterventions).toBeGreaterThan(0);expect(run.metrics.openWellRate).toBe(1);
 expect(checks).toBe(10);
 expect(run.samples).toHaveLength(3);expect(run.samples.every(s=>s.source==="search"&&s.search?.recovery&&s.search.behaviorChoice===s.candidates[s.chosen].id)).toBe(true);
 expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:run.samples})).toEqual(run.samples);expect(JSON.stringify(student)).toBe(before);
 expect(correctiveEpisode(student,options,safeTeacher)).toEqual(run);
});

it("keeps the full rollout budget even after the label quota and records late-game examples",()=>{
 const run=correctiveEpisode(student,{...options,seed:100001,maxPieces:110,perSeed:4,interventionRate:1},(_state,choices)=>{
  const score=(c:typeof choices[number])=>rightWellValue(c.state)+(c.features[7] ? 34 : c.features[4]*4*1.2)-(c.actions[0]==="hold" ? .05 : 0);
  return [...choices].sort((a,b)=>score(b)-score(a))[0].id;
 });
 expect(run.metrics.pieces).toBe(110);expect(run.samples.length).toBeLessThanOrEqual(4);expect(run.samples.some(s=>s.step>=100)).toBe(true);
 expect(new Set(run.samples.map(s=>s.id)).size).toBe(run.samples.length);
 expect(()=>correctiveEpisode(student,{...options,interventionRate:2},safeTeacher)).toThrow();
});
