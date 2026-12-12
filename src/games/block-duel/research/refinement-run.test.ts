import {it,expect,vi} from "vitest";
import {refinementSeeds,refineLabModels} from "./refinement-run";
import {refinementTrainingSeeds} from "./policy-refinement";
import {trainLabModels} from "./lab-training";
import {sampleFromChoice,parseLabModel} from "./lab-data";
import {newEpisode,placements} from "./environment";
import * as search from "./right-well-search";
it("uses fresh seeds, rotates only training seeds, and excludes every exposed seed from later tests",()=>{
 const result=refinementSeeds(41001,[41001,41003]);expect(result).toEqual({seeds:[41002,41004,41005,41006],validationSeeds:[41007,41008]});
 const options={...result,population:4,generations:2,seed:42,maxPieces:10,seedBatchSize:2};expect(refinementTrainingSeeds(options,0)).toEqual([41002,41004]);expect(refinementTrainingSeeds(options,1)).toEqual([41005,41006]);expect(refinementTrainingSeeds(options,2)).toEqual([41002,41004]);
});
it("allocates broad disjoint training and selection pools while preserving defaults and rejecting impossible budgets",()=>{
 const result=refinementSeeds(600001,[600001,600005],{training:128,validation:40});
 expect(result.seeds).toHaveLength(128);expect(result.validationSeeds).toHaveLength(40);
 expect(new Set([...result.seeds,...result.validationSeeds]).size).toBe(168);expect(result.seeds[0]).toBe(600002);
 expect([...result.seeds,...result.validationSeeds]).not.toContain(600005);
 expect(()=>refinementSeeds(1,[],{training:129,validation:2})).toThrow(/1–128/);
 expect(()=>refinementSeeds(1,[],{training:4,validation:0})).toThrow(/1–40/);
 expect(()=>refinementSeeds(1,[],{training:4.5,validation:2})).toThrow();
 expect(()=>refinementSeeds(2147483500,[],{training:128,validation:40})).toThrow(/Không đủ/);
});
it("refines v4 in the worker-compatible pure pipeline without search or label mutation and keeps audit metadata",()=>{
 const samples=[201,205].map(seed=>{const state=newEpisode(seed),c=placements(state);return sampleFromChoice(seed,state,c,0);}),original=JSON.stringify(samples);
 const models=[...trainLabModels("refine-base",samples,{kind:"neural",neuralVersion:4,epochs:1,recoveryCount:0,learningRate:.001,seed:42})],base=models.at(-1)!,options={population:4,generations:1,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:10},progress:unknown[]=[];
 const spy=vi.spyOn(search,"searchRightWell").mockImplementation(()=>{throw new Error("Inference must not call teacher");});
 try {
  const fit=()=>[...refineLabModels("tune",base,samples,options,[],p=>progress.push(p))],results=fit();expect(results).toEqual(fit());expect(results.length).toBeGreaterThanOrEqual(1);expect(progress.length).toBeGreaterThan(0);expect(JSON.stringify(samples)).toBe(original);expect(spy).not.toHaveBeenCalled();
  results.forEach(m=>{expect(parseLabModel(m)).toEqual({...m,selection:undefined});expect(m.dataSeeds).toContain(41001);expect(m.dataSeeds).toContain(42001);expect(m.refinement!.baseId).toBe(base.id);});
  expect(()=>[...refineLabModels("bad",base,samples.slice(0,1),options,[])]).toThrow(/dữ liệu/);
 }finally {spy.mockRestore();}
},10000);
