import {describe,it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {LAB_VERSION,parseDataset,parseLabModel,sampleFromChoice,splitDataset,datasetId,type LabModel} from "./lab-data";
import {trainEpochs} from "./training";

function sample(seed:number) {const state=newEpisode(seed);return sampleFromChoice(seed,state,placements(state),0);}
const file=(samples:unknown[])=>({kind:"block-duel-dataset",version:LAB_VERSION,samples});
describe("web AI Lab files and learning boundaries",()=>{
  it("preserves longer validation selection while rejecting leaked, duplicate or impossible summaries",()=>{
    const next=trainEpochs([sample(101)],[sample(105)],{epochs:1,learningRate:.05,seed:42}).next().value!,seeds=Array.from({length:40},(_,i)=>190001+i);
    const checkpoint:LabModel={kind:"block-duel-model",version:LAB_VERSION,id:"long-selection",name:"Long validation",model:next.model,metrics:next.row,trainCount:1,validationCount:1,dataSeeds:[101,105,...seeds],selection:{seeds,maxPieces:500,pieces:20000,quads:1000,openWellRate:.99,score:1015}};
    expect(parseLabModel(checkpoint)).toEqual(checkpoint);
    for(const selection of [{...checkpoint.selection!,seeds:[seeds[0],seeds[0]]},{...checkpoint.selection!,seeds:[200001]},{...checkpoint.selection!,pieces:20001},{...checkpoint.selection!,openWellRate:1.1},{...checkpoint.selection!,maxPieces:501}])expect(()=>parseLabModel({...checkpoint,selection})).toThrow();
  });
  it("exports human choices with disjoint whole-seed partitions, no private bag or transport",()=>{
    const a=sample(101),b=sample(105);
    const samples=parseDataset(file([a,b]));expect(splitDataset(samples)).toMatchObject({training:[a],validation:[b]});
    expect(samples[0]).not.toHaveProperty("rng");expect(samples[0]).not.toHaveProperty("queue");
    expect(parseDataset(file([{...a,source:"assisted"}]))[0].source).toBe("assisted");
    expect(()=>parseDataset(file([{...a,split:"validation"}]))).toThrow();
    expect(()=>parseDataset(file([a,a]))).toThrow();
    expect(()=>splitDataset([a])).toThrow(/105/);
  });
  it("rejects incompatible or malformed data before a worker can train",()=>{
    const a=sample(101);
    expect(()=>parseDataset({...file([a]),version:"other"})).toThrow();
    expect(()=>parseDataset(file([{...a,chosen:-1}]))).toThrow();
    expect(()=>parseDataset(file([{...a,candidates:[{id:"bad",features:[Infinity],actions:["drop"]}]}]))).toThrow();
    expect(()=>parseDataset(file([{...a,candidates:[{...a.candidates[0],actions:["drop","drop"]}]}]))).toThrow();
  });
  it("produces importable checkpoints and permits stopping between epochs",()=>{
    const {training,validation}=splitDataset([sample(101),sample(105)]);
    const iterator=trainEpochs(training,validation,{epochs:3,learningRate:.05,seed:42});
    const first=iterator.next();expect(first.done).toBe(false);
    const checkpoint:LabModel={kind:"block-duel-model",version:LAB_VERSION,id:"test-1",name:"Test epoch 1",model:first.value!.model,metrics:first.value!.row,trainCount:1,validationCount:1,dataSeeds:[101,105]};
    expect(parseLabModel(JSON.parse(JSON.stringify(checkpoint)))).toEqual(checkpoint);
    expect(()=>parseLabModel({...checkpoint,model:{...checkpoint.model,weights:Array(6).fill(1e100)}})).toThrow();
    expect(()=>parseLabModel({...checkpoint,version:"other"})).toThrow();
    iterator.return();expect(iterator.next().done).toBe(true);
  });
  it("records reproducible training configuration and changes dataset identity when a label changes",()=>{
    const samples=[sample(101),sample(105)];const copy=JSON.parse(JSON.stringify(samples));
    expect(datasetId(samples)).toBe(datasetId(copy));copy[0].chosen=1;
    expect(datasetId(samples)).not.toBe(datasetId(copy));
    const first=trainEpochs([samples[0]],[samples[1]],{epochs:1,learningRate:.05,seed:42}).next().value!;
    const m:LabModel={kind:"block-duel-model",version:LAB_VERSION,id:"recorded",name:"Recorded",model:first.model,metrics:first.row,trainCount:1,validationCount:1,dataSeeds:[101,105],training:{epochs:1,learningRate:.05,seed:42},datasetId:datasetId(samples)};
    expect(parseLabModel(m).training).toEqual(m.training);
    expect(()=>parseLabModel({...m,training:{...m.training,learningRate:100}})).toThrow();
  });
});
