import {it,expect} from "vitest";
import {newEpisode,placements} from "./environment";
import {LAB_VERSION,sampleFromChoice,canonicalDatasetId,datasetId,parseDataset} from "./lab-data";
import {trainLabModels} from "./lab-training";
import {refineLabModels} from "./refinement-run";
it("keeps canonical identity after parser/reload and rejects actual choice changes",()=>{
 const samples=[201,205].map(seed=>{const state=newEpisode(seed);return sampleFromChoice(seed,state,placements(state),0);}),parsed=parseDataset({kind:"block-duel-dataset",version:LAB_VERSION,samples:JSON.parse(JSON.stringify(samples))});
 expect(datasetId(samples)).not.toBe(datasetId(parsed));expect(canonicalDatasetId(samples)).toBe(canonicalDatasetId(parsed));
 const base=[...trainLabModels("canonical",samples,{kind:"neural",neuralVersion:4,epochs:1,learningRate:.001,recoveryCount:0,seed:42})].at(-1)!,options={population:4,generations:1,seed:42,seeds:[41001],validationSeeds:[42001],maxPieces:10};
 expect([...refineLabModels("resume",base,parsed,options,[])].length).toBeGreaterThan(0);
 const changed=structuredClone(parsed);changed[0].chosen=1;expect(canonicalDatasetId(changed)).not.toBe(base.datasetCanonicalId);expect(()=>[...refineLabModels("bad",base,changed,options,[])]).toThrow(/dữ liệu/);
});
