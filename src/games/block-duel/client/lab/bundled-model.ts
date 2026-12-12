import {parseLabModel,type LabModel} from "../../research/lab-data";
export const BUNDLED_NEURAL_ID="neural-v30-frozen";
export async function loadBundledModels(signal?:AbortSignal):Promise<LabModel[]> {
 const models=await Promise.all(["linear-v30","neural-v30"].map(async name=>{
  const response=await fetch(`/games/block-duel/ai/${name}.json`,{signal});
  if(!response.ok)throw new Error("Không tải được Neural V30. Hãy thử lại.");
  return parseLabModel(await response.json());
 }));
 const [linear,neural]=models;
 if(neural.id!==BUNDLED_NEURAL_ID||neural.model.kind!=="neural-placement"||linear.model.kind!=="linear-placement"||neural.baselineId!==linear.id||neural.datasetId!==linear.datasetId)throw new Error("Cặp checkpoint V30 không khớp.");
 return models;
}
