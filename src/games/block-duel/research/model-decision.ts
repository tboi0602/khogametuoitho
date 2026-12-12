import type {State} from "../logic/types";
import {placements,type Placement} from "./environment";
import {score,type LinearModel} from "./policy";
import {neuralScores,type NeuralModel} from "./neural-model";
import {searchRightWell,type SearchOptions} from "./right-well-search";
export type PlacementModel=LinearModel|NeuralModel;
export function modelScores(model:PlacementModel,state:State,candidates:readonly Placement[]) {
  return model.kind==="neural-placement" ? neuralScores(model,state,candidates) : candidates.map(c=>score(c.features,model.weights));
}
export function chooseModel(model:PlacementModel,state:State,candidates:readonly Placement[]) {
  const scores=modelScores(model,state,candidates);return scores.indexOf(Math.max(...scores));
}
export function planWithModel(state:State,options:SearchOptions,model?:PlacementModel) {
  if(model?.kind!=="neural-placement") return searchRightWell(state,options,model?.weights);
  const candidates=placements(state),scores=neuralScores(model,state,candidates);
  return searchRightWell(state,options,undefined,new Map(candidates.map((c,i)=>[c.id,scores[i]])));
}
