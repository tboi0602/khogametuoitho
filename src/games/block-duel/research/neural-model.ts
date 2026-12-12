import {NEURAL_INPUTS,neuralInput,observationFromState,type SparseInput} from "./placement-observation";
import type {State} from "../logic/types";
import type {Placement} from "./environment";
import {WELL_INPUTS,wellInput} from "./well-input";
import {CONTEXT_INPUTS,contextInput} from "./context-input";
import {AFTER_INPUTS,afterContextInput} from "./after-context-input";
import {TOPOLOGY_INPUTS,topologyInput} from "./topology-input";
import {seededRandom} from "./policy";
export const NEURAL_HIDDEN=24,NEURAL_PARAMETERS=NEURAL_INPUTS*NEURAL_HIDDEN+2*NEURAL_HIDDEN;
export type ResidualLimit=1|4|16;
export type NeuralVersion=1|2|3|4|5|6;
export type NeuralModel={schema:1;kind:"neural-placement";input:"board-hold-next-v1"|"topology-hold-next-v2"|"topology-ranker-v3"|"well-ranker-v4"|"well-context-v5"|"well-after-context-v6";hidden:24;weights:number[];baseWeights?:number[];residualLimit?:number};
export function inputCount(model:NeuralModel) {return model.input==="well-after-context-v6" ? AFTER_INPUTS : model.input==="well-context-v5" ? CONTEXT_INPUTS : model.input==="well-ranker-v4" ? WELL_INPUTS : model.input!=="board-hold-next-v1" ? TOPOLOGY_INPUTS : NEURAL_INPUTS;}
export function createNeuralModel(seed:number,version:NeuralVersion=2,baseWeights?:number[],residualLimit?:ResidualLimit):NeuralModel {
  if(residualLimit!==undefined&&(version<4||![1,4,16].includes(residualLimit))) throw new Error("Configurable nonlinear correction requires v4+ and a documented bound.");
  const inputs=version===6 ? AFTER_INPUTS : version===5 ? CONTEXT_INPUTS : version===4 ? WELL_INPUTS : version>=2 ? TOPOLOGY_INPUTS : NEURAL_INPUTS,parameters=inputs*NEURAL_HIDDEN+2*NEURAL_HIDDEN;
  const random=seededRandom(seed),weights=Array.from({length:parameters},(_,i)=>i>=inputs*NEURAL_HIDDEN&&(version>=2||i<inputs*NEURAL_HIDDEN+NEURAL_HIDDEN) ? 0 : (random()*2-1)*Math.sqrt(6/(i<inputs*NEURAL_HIDDEN ? inputs+NEURAL_HIDDEN : NEURAL_HIDDEN+1)));
  return {schema:1,kind:"neural-placement",input:version===6 ? "well-after-context-v6" : version===5 ? "well-context-v5" : version===4 ? "well-ranker-v4" : version===3 ? "topology-ranker-v3" : version===2 ? "topology-hold-next-v2" : "board-hold-next-v1",hidden:24,weights,...(version>=2 ? {baseWeights:[...(baseWeights??Array<number>(version>=3 ? inputs : 10).fill(0))],residualLimit:residualLimit??(version>=5 ? 4 : version>=3 ? 1 : 4)} : {})};
}
export function parseNeuralModel(raw:unknown):NeuralModel {
  const m=raw as NeuralModel;
  if(!m||m.schema!==1||m.kind!=="neural-placement"||!["board-hold-next-v1","topology-hold-next-v2","topology-ranker-v3","well-ranker-v4","well-context-v5","well-after-context-v6"].includes(m.input)||m.hidden!==24||!Array.isArray(m.weights)||m.weights.length!==inputCount(m)*NEURAL_HIDDEN+2*NEURAL_HIDDEN||!m.weights.every(x=>Number.isFinite(x)&&Math.abs(x)<=100)) throw new Error("Model neural sai cấu trúc hoặc trọng số.");
  if(m.input!=="board-hold-next-v1"&&(!Array.isArray(m.baseWeights)||m.baseWeights.length!==(m.input==="topology-hold-next-v2" ? 10 : inputCount(m))||!m.baseWeights.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000)||(["well-ranker-v4","well-context-v5","well-after-context-v6"].includes(m.input) ? ![1,4,16].includes(m.residualLimit!) : m.residualLimit!==(m.input==="topology-ranker-v3" ? 1 : 4)))) throw new Error("Invalid neural residual base.");
  return {...m,weights:[...m.weights],...(m.baseWeights ? {baseWeights:[...m.baseWeights]} : {})};
}
export function neuralForward(model:NeuralModel,input:SparseInput) {
  const weights=model.weights,inputs=inputCount(model);
  const hidden=new Float64Array(NEURAL_HIDDEN);let value=0;
  for(let h=0;h<NEURAL_HIDDEN;h++) {
    let sum=weights[inputs*NEURAL_HIDDEN+h];
    for(let j=0;j<input.indices.length;j++) sum+=weights[h*inputs+input.indices[j]]*input.values[j];
    hidden[h]=Math.tanh(sum);value+=hidden[h]*weights[inputs*NEURAL_HIDDEN+NEURAL_HIDDEN+h];
  }
  let base=0;
  if(model.input!=="board-hold-next-v1"&&model.baseWeights) for(let j=0;j<input.indices.length;j++) {const i=input.indices[j]-(model.input==="topology-hold-next-v2" ? inputs-10 : 0);if(i>=0&&i<model.baseWeights.length) base+=input.values[j]*model.baseWeights[i];}
  const residual=model.input!=="board-hold-next-v1",bounded=Math.tanh(value),derivative=residual ? model.residualLimit!*(1-bounded*bounded) : 1;
  return {value:residual ? base+model.residualLimit!*bounded : value,hidden,derivative};
}
export function neuralScores(model:NeuralModel,state:State,candidates:readonly Placement[]) {
  const observation=observationFromState(state);
  return candidates.map(c=>neuralForward(model,model.input==="well-after-context-v6" ? afterContextInput(observation,c.state.board,c.features) : model.input==="well-context-v5" ? contextInput(observation,c.state.board,c.features) : model.input==="well-ranker-v4" ? wellInput(observation,c.state.board,c.features) : model.input!=="board-hold-next-v1" ? topologyInput(observation,c.state.board,c.features) : neuralInput(observation,c.state.board,c.features)).value);
}
