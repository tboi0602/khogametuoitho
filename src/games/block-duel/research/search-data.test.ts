import {it,expect} from "vitest";
import {createSearchDataRun,nextSearchData,parseSearchDataRun} from "./search-data";
import {LAB_VERSION,parseDataset,appendGeneratedSamples,type LabSample} from "./lab-data";

it("creates disjoint 80/20 search labels and resumes exactly after a JSON checkpoint",()=>{
  const initial=createSearchDataRun("test",10,2001,[2001],{depth:3,width:8});
  const collect=(start:typeof initial,n:number)=>{
    let run=start;const samples:LabSample[]=[];
    for(let i=0;i<n;i++) {const next=nextSearchData(run);if(!next) break;samples.push(next.sample);run=next.run;}
    return {samples,run};
  };
  const first=collect(initial,3),resume=collect(parseSearchDataRun(JSON.parse(JSON.stringify(first.run))),7),whole=collect(initial,10);
  expect([...first.samples,...resume.samples]).toEqual(whole.samples);expect(resume.run).toEqual(whole.run);
  expect(whole.run).toMatchObject({created:10,train:8,validation:2});expect(nextSearchData(whole.run)).toBeNull();
  expect(whole.samples.every(s=>s.seed!==2001&&s.source==="search"&&s.search?.depth===3)).toBe(true);
  expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:whole.samples})).toEqual(whole.samples);
  expect(initial.created).toBe(0);
},15000);
it("never overwrites existing personal labels, even if the IDs collide",()=>{
  const result=nextSearchData(createSearchDataRun("test",10,2001,[],{depth:3,width:8}))!;
  const personal:LabSample={...result.sample,source:"played",chosen:(result.sample.chosen+1)%result.sample.candidates.length};
  const merged=appendGeneratedSamples([personal],[result.sample]);
  expect(merged).toEqual([personal]);expect(merged[0]).toBe(personal);
});
it("skips a seed used by a human during pause without resetting progress",()=>{
  const first=nextSearchData(createSearchDataRun("test",10,2001,[],{depth:3,width:8}))!;
  const next=nextSearchData({...first.run,reservedSeeds:[2001]})!;
  expect(next.run.created).toBe(2);expect(next.sample.seed).not.toBe(2001);
  expect(first.run.created).toBe(1);
});
it("rejects malformed cursor and source metadata while old labels stay importable",()=>{
  const run=createSearchDataRun("test",10,2001,[],{depth:3,width:8});
  expect(()=>parseSearchDataRun({...run,created:2})).toThrow();
  expect(()=>createSearchDataRun("test",5001,2001,[],{depth:3,width:8})).toThrow();
  const sample=nextSearchData(run)!.sample;
  expect(()=>parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[{...sample,search:undefined}]})).toThrow();
  expect(parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:[{...sample,source:"played",search:undefined}]})).toHaveLength(1);
});
