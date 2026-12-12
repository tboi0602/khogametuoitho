"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {State} from "../../logic/types";
import type {SearchOptions,SearchResult} from "../../research/right-well-search";
import type {PlacementModel} from "../../research/model-decision";
import type {SearchRequest,SearchResponse} from "./search.worker";
export function useSearchPlayer() {
  const worker=useRef<Worker|null>(null),serial=useRef(0),pending=useRef<((result:{result:SearchResult;ms:number}|null)=>void)|null>(null);
  const [thinking,setThinking]=useState(false),[error,setError]=useState("");
  const cancel=useCallback(()=>{serial.current++;worker.current?.terminate();worker.current=null;pending.current?.(null);pending.current=null;setThinking(false);},[]);
  useEffect(()=>()=>{worker.current?.terminate();pending.current?.(null);pending.current=null;},[]);
  const decide=useCallback((state:State,options:SearchOptions,model?:PlacementModel)=>{
    if(pending.current) return Promise.resolve(null);
    setThinking(true);setError("");
    return new Promise<{result:SearchResult;ms:number}|null>(resolve=>{
      pending.current=resolve;const id=++serial.current;
      try {
        if(!worker.current) worker.current=new Worker(new URL("./search.worker.ts",import.meta.url));
        const instance=worker.current;
        instance.onmessage=({data}:MessageEvent<SearchResponse>)=>{
          if(data.id!==serial.current) return;
          pending.current=null;setThinking(false);
          if("error" in data) {setError(data.error);resolve(null);}else resolve({result:data.result,ms:data.ms});
        };
        instance.onerror=event=>{event.preventDefault();if(id!==serial.current) return;setError("Worker tìm kiếm gặp lỗi. Hãy mở lại ván hoặc chọn chấm một nước.");cancel();};
        instance.postMessage({id,state,options,model} satisfies SearchRequest);
      } catch {setError("Không mở được Worker tìm kiếm trên trình duyệt này.");cancel();}
    });
  },[cancel]);
  return {thinking,error,decide,cancel};
}
