import {runEpisode} from "./episode";
import {LAB_VERSION,type LabModel} from "./lab-data";
import {DEFAULT_SEARCH,type SearchOptions} from "./right-well-search";
import {DEFAULT_WEIGHTS} from "./policy";
export type EvaluationRow=ReturnType<typeof runEpisode>["metrics"]&{policy:"heuristic"|"model"|"linear"|"search"|"model-search";label:string};
export function* compareNeural(model:LabModel,baseline:LabModel,seeds:number[],maxPieces:number,search:SearchOptions=DEFAULT_SEARCH) {
  if(model.model.kind!=="neural-placement"||baseline.model.kind!=="linear-placement"||!model.datasetId||model.datasetId!==baseline.datasetId||model.trainCount!==baseline.trainCount||model.validationCount!==baseline.validationCount) throw new Error("Cần checkpoint tuyến tính được train trên cùng bộ mẫu với neural.");
  if(seeds.some(s=>model.dataSeeds.includes(s)||baseline.dataSeeds.includes(s))) throw new Error("Seed đánh giá trùng dữ liệu train hoặc validation.");
  const modes=[{policy:"model",label:"Neural tự chơi",weights:DEFAULT_WEIGHTS,neural:model.model,search:undefined},
    {policy:"linear",label:"Tuyến tính tự chơi",weights:baseline.model.weights,neural:undefined,search:undefined},
    {policy:"search",label:`Tìm kiếm ${search.depth} khối`,weights:DEFAULT_WEIGHTS,neural:undefined,search},
    {policy:"model-search",label:`Neural + tìm kiếm ${search.depth} khối`,weights:DEFAULT_WEIGHTS,neural:model.model,search}] as const;
  for(const seed of seeds) for(const mode of modes) {
    const {metrics}=runEpisode(seed,maxPieces,mode.weights,LAB_VERSION,"test",undefined,mode.search,mode.policy!=="search",mode.neural);
    yield {...metrics,policy:mode.policy,label:mode.label} satisfies EvaluationRow;
  }
}
