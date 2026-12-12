import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {sampleFromChoice,canonicalDatasetId,parseLabModel,type LabSample} from "./lab-data";
import {teacherProbabilities,teacherValueInputId,type TeacherValueMap} from "./distillation-targets";
import {prepareNeuralData,trainNeuralEpochs,evaluateNeuralTargetLoss} from "./neural-training";
import {createNeuralModel} from "./neural-model";
import {trainLabModels} from "./lab-training";
import {trainEpochs,evaluateTargetLoss} from "./training";

function sample(seed:number,source:LabSample["source"]="search"):LabSample {
 const state=newEpisode(seed),all=placements(state),choices=[all[0],all.find(c=>c.actions[0]==="hold")!];
 return {...sampleFromChoice(seed,state,choices,0),source,search:source==="search"?{runId:"complete-root-test",depth:3,width:8}:undefined};
}
function rows(samples:LabSample[]):TeacherValueMap {return new Map(samples.map(s=>[s.id,{id:s.id,candidateIds:s.candidates.map(c=>c.id),values:[-100000,-99992],inputId:teacherValueInputId(s)}]));}

it("keeps human corrections authoritative and preserves labels/fingerprints while adding soft targets in memory",()=>{
 const search=sample(201),played=sample(202,"played"),before=JSON.stringify([search,played]),identity=canonicalDatasetId([search,played]),teacher={values:rows([search,played]),temperature:4};
 const p=teacherProbabilities(search,teacher)!;expect(p.reduce((a,b)=>a+b,0)).toBeCloseTo(1,14);expect(p[1]).toBeGreaterThan(.88);
 for(const source of ["human","played","correction"] as const)expect(teacherProbabilities({...search,source},teacher)).toBeUndefined();
 const prepared=prepareNeuralData([search,played],4,teacher).prepared;expect(prepared[0].targets).toEqual(p);expect(prepared[1].targets).toBeUndefined();expect(prepared.map(s=>s.chosen)).toEqual([0,0]);
 expect(teacherValueInputId({...search,source:"correction",chosen:1})).toBe(teacherValueInputId(search));
 expect(canonicalDatasetId([search,played])).toBe(identity);expect(JSON.stringify([search,played])).toBe(before);
 const bad=rows([search]),row=bad.get(search.id)!;expect(()=>teacherProbabilities(search,{values:new Map([[search.id,{...row,candidateIds:[...row.candidateIds].reverse()}]]),temperature:4})).toThrow();
 expect(()=>teacherProbabilities(search,{values:new Map([[search.id,{...row,inputId:"bad"}]]),temperature:4})).toThrow();
});

it("trains both students toward the teacher distribution without rewriting the original hard choice",()=>{
 const samples=[sample(201),sample(202),sample(205)],teacher={values:rows(samples),temperature:4},prepared=prepareNeuralData(samples,4,teacher).prepared,train=prepared.slice(0,2),val=prepared.slice(2);
 const options={epochs:8,learningRate:.003,seed:42,neuralVersion:4 as const,residualLimit:16 as const},initial=createNeuralModel(42,4,undefined,16),models=[...trainNeuralEpochs(train,val,options)];
 expect(evaluateNeuralTargetLoss(train,models.at(-1)!.model)).toBeLessThan(evaluateNeuralTargetLoss(train,initial));expect(samples.every(s=>s.chosen===0)).toBe(true);
 const zero=Array<number>(10).fill(0),quad=[...zero];quad[7]=1;const choices=[{candidates:[{features:zero},{features:quad}],chosen:0,targets:[.1,.9]}],linear=[...trainEpochs(choices,choices,{epochs:30,learningRate:.1,seed:42})].at(-1)!;
 expect(linear.model.weights[7]).toBeGreaterThan(0);expect(evaluateTargetLoss(choices,linear.model.weights)).toBeLessThan(evaluateTargetLoss(choices,zero));expect(choices[0].chosen).toBe(0);
});

it("exports paired checkpoints with shared targets and raw-data identity, retaining personal choices",()=>{
 const samples=[sample(201,"played"),sample(202),sample(205)],before=JSON.stringify(samples),options={kind:"neural" as const,neuralVersion:4 as const,epochs:1,learningRate:.001,seed:42,recoveryCount:0,distillationTemperature:4,teacherValuesId:"b".repeat(64)},teacher=rows(samples);
 const models=[...trainLabModels("soft-target",samples,options,undefined,teacher)],model=models.at(-1)!,linear=models.find(m=>m.id===model.baselineId)!;
 expect(model.training?.teacherValueCount).toBe(2);expect(linear.training?.teacherValueCount).toBe(2);expect(model.datasetCanonicalId).toBe(linear.datasetCanonicalId);expect(model.trainCount).toBe(2);expect(model.validationCount).toBe(1);
 expect(parseLabModel(JSON.parse(JSON.stringify(model)))).toEqual(model);expect(JSON.stringify(samples)).toBe(before);
 expect(()=>[...trainLabModels("missing",samples,options)]).toThrow(/giáo viên/);
});
