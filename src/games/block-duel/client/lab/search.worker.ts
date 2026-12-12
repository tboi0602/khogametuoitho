import {planWithModel,type PlacementModel} from "../../research/model-decision";
import {type SearchOptions,type SearchResult} from "../../research/right-well-search";
import type {State} from "../../logic/types";
export type SearchRequest={id:number;state:State;options:SearchOptions;model?:PlacementModel};
export type SearchResponse={id:number;result:SearchResult;ms:number}|{id:number;error:string};
const worker=self as unknown as {onmessage:((event:MessageEvent<SearchRequest>)=>void)|null;postMessage:(data:SearchResponse)=>void};
worker.onmessage=({data})=>{
  try {const start=performance.now(),result=planWithModel(data.state,data.options,data.model);worker.postMessage({id:data.id,result,ms:performance.now()-start});}
  catch(error) {worker.postMessage({id:data.id,error:error instanceof Error ? error.message : "Không tìm được nước đặt."});}
};
