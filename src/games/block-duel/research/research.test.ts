import {describe,it,expect} from "vitest";
import {newEpisode,placements,executePlacement,FEATURE_NAMES} from "./environment";
import {runEpisode,type Sample} from "./episode";
import {DEFAULT_WEIGHTS,parseModel} from "./policy";
import {parseConfig} from "./config";
import {evaluate,train,validateSamples} from "./training";

const config={schema:1,maxPieces:10,seeds:{train:[1],validation:[2],test:[3]},teacherWeights:DEFAULT_WEIGHTS,training:{epochs:2,learningRate:.1,seed:42}};
describe("offline solo research environment",()=>{
  it("enumerates unique reachable placements through real actions without mutating the source",()=>{
    const state=newEpisode(10),before=structuredClone(state),candidates=placements(state);
    expect(candidates.length).toBeGreaterThan(8);expect(new Set(candidates.map(c=>c.id)).size).toBe(candidates.length);
    for(const candidate of candidates) {
      const replay=structuredClone(state);executePlacement(replay,candidate.actions);
      expect(replay).toEqual(candidate.state);expect(replay.pieces).toBe(1);
      expect(candidate.features).toHaveLength(FEATURE_NAMES.length);
      expect(candidate.features.every(value=>value>=0&&value<=1)).toBe(true);
    }
    expect(state).toEqual(before);
    state.settings.mode="versus";expect(placements(state)).toEqual([]);expect(()=>executePlacement(state,["drop"])).toThrow(/solo/);
  });
  it("reproduces a complete seeded rollout and enforces the piece budget",()=>{
    const a=runEpisode(17,10,DEFAULT_WEIGHTS,"hash","train"),b=runEpisode(17,10,DEFAULT_WEIGHTS,"hash","train");
    const stable=(run:ReturnType<typeof runEpisode>)=>({...run,metrics:{...run.metrics,decisionMs:0}});
    expect(stable(a)).toEqual(stable(b));expect(a.metrics.pieces).toBeLessThanOrEqual(10);
    const state=newEpisode(17);for(const actions of a.replay.actions) executePlacement(state,actions);
    expect({pieces:state.pieces,lines:state.lines,score:state.score,status:state.status}).toEqual(a.replay.final);
    expect(stable(runEpisode(17,10,"random","hash","train"))).toEqual(stable(runEpisode(17,10,"random","hash","train")));
  });
  it("rejects mixed seeds, malformed config, and invalid placement commands",()=>{
    expect(parseConfig(config).maxPieces).toBe(10);
    expect(()=>parseConfig({...config,seeds:{...config.seeds,test:[1]}})).toThrow(/unique/);
    expect(()=>parseConfig({...config,maxPieces:0})).toThrow();
    expect(()=>executePlacement(newEpisode(1),["drop","drop"])).toThrow();
  });
});
describe("supervised placement model",()=>{
  function samples(seed:number,split:"train"|"validation") {
    const data:Sample[]=[];runEpisode(seed,12,DEFAULT_WEIGHTS,"hash",split,sample=>data.push(sample));return data;
  }
  it("exports only candidate features/actions and refuses leakage, wrong versions or duplicates",()=>{
    const data=samples(1,"train");validateSamples(data,"train",[1],"hash");
    expect(data[0]).not.toHaveProperty("rng");expect(data[0]).not.toHaveProperty("queue");
    expect(()=>validateSamples(data,"validation",[2],"hash")).toThrow();
    expect(()=>validateSamples(data,"train",[1],"other")).toThrow();
    expect(()=>validateSamples([...data,data[0]],"train",[1],"hash")).toThrow();
  });
  it("learns finite weights, lowers imitation loss and repeats exactly with the same seed",()=>{
    const data=samples(1,"train"),validation=samples(2,"validation");
    const initial=evaluate(data,Array(6).fill(0));
    const fit=()=>{
      const models:unknown[]=[];train(data,validation,{epochs:10,learningRate:.2,seed:42},(row,model)=>{expect(Number.isFinite(row.validationLoss)).toBe(true);models.push(model);});return models;
    };
    const models=fit();expect(models).toEqual(fit());
    const last=parseModel(models.at(-1));expect(evaluate(data,last.weights).loss).toBeLessThan(initial.loss);
    expect(()=>parseModel({...last,weights:[NaN]})).toThrow();
    expect(()=>parseModel(last,"wrong-version")).toThrow(/version/);
  });
});
