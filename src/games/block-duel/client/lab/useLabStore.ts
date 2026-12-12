"use client";
import {useEffect,useRef,useState} from "react";
import {LAB_VERSION,MAX_SAMPLES,parseDataset,parseLabModel,appendGeneratedSamples,type LabModel,type LabSample} from "../../research/lab-data";
import type {SearchDataRun} from "../../research/search-data";
import {loadLab,saveLab,readJsonFile,downloadJson} from "./storage";

export function useLabStore() {
  const [samples,setSamples]=useState<LabSample[]>([]),[models,setModels]=useState<LabModel[]>([]);
  const [searchRun,setSearchRun]=useState<SearchDataRun|null>(null);
  const [loaded,setLoaded]=useState(false),[storageMessage,setStorageMessage]=useState("Đang mở dữ liệu trên máy…");
  const [autoSave,setAutoSave]=useState(false);
  const [undo,setUndo]=useState<{samples:LabSample[];models:LabModel[];searchRun:SearchDataRun|null}|null>(null);
  useEffect(()=>{
    let cancelled=false;
    void loadLab().then(saved=>{if(!cancelled) {setSamples(saved.samples);setModels(saved.models);setSearchRun(saved.searchRun??null);setAutoSave(true);setStorageMessage("Tự lưu trên trình duyệt này. Xuất tệp để sao lưu hoặc chuyển máy.");}}).catch(()=>{if(!cancelled) setStorageMessage("Không mở được lưu trữ trên máy. Bạn vẫn có thể làm việc và xuất tệp để giữ dữ liệu. Dữ liệu cũ không bị ghi đè.");}).finally(()=>{if(!cancelled) setLoaded(true);});
    return ()=>{cancelled=true;};
  },[]);
  const latest=useRef({samples,models,searchRun}),dirty=useRef(false),writes=useRef(Promise.resolve());
  useEffect(()=>{latest.current={samples,models,searchRun};dirty.current=true;},[samples,models,searchRun]);
  useEffect(()=>{
    if(!loaded||!autoSave) return;
    const flush=()=>{
      if(!dirty.current) return;dirty.current=false;
      const snapshot=latest.current;
      writes.current=writes.current.then(()=>saveLab(snapshot)).catch(()=>setStorageMessage("Không tự lưu được. Hãy xuất dữ liệu và model trước khi đóng tab."));
    };
    const timer=setInterval(flush,400);
    return ()=>{clearInterval(timer);flush();};
  },[loaded,autoSave]);
  const addSample=(sample:LabSample)=>{
    if(samples.length>=MAX_SAMPLES&&!samples.some(s=>s.id===sample.id)) throw new Error("Đã đủ 5.000 mẫu. Hãy xuất bộ dữ liệu hiện tại.");
    setSamples(previous=>{
      if(previous.length>=MAX_SAMPLES&&!previous.some(s=>s.id===sample.id)) return previous;
      return [...previous.filter(s=>s.id!==sample.id),sample];
    });
  };
  const addSamples=(incoming:LabSample[])=>setSamples(previous=>appendGeneratedSamples(previous,incoming));
  const acceptSearch=(sample:LabSample,run:SearchDataRun)=>{
    addSamples([sample]);setSearchRun(run);
  };
  const addModel=(model:LabModel)=>setModels(previous=>[...previous.filter(m=>m.id!==model.id),model].slice(-200));
  const importData=async(file:File)=>{
    const incoming=parseDataset(await readJsonFile(file)),merged=new Map(samples.map(sample=>[sample.id,sample]));
    for(const sample of incoming) merged.set(sample.id,sample);
    if(merged.size>MAX_SAMPLES) throw new Error("Sau khi nhập sẽ vượt 5.000 mẫu.");
    setSamples([...merged.values()]);return incoming.length;
  };
  const importModel=async(file:File)=>{const model=parseLabModel(await readJsonFile(file));addModel(model);return model;};
  const exportData=()=>downloadJson("block-duel-dataset.json",{kind:"block-duel-dataset",version:LAB_VERSION,samples});
  const clearLab=()=>{setUndo({samples,models,searchRun});setSamples([]);setModels([]);setSearchRun(null);};
  const restoreLab=()=>{
    if(!undo) return;
    const merged=new Map(undo.samples.map(sample=>[sample.id,sample]));for(const sample of samples) merged.set(sample.id,sample);
    if(merged.size>MAX_SAMPLES) throw new Error("Khôi phục sẽ vượt 5.000 mẫu. Hãy xuất bộ dữ liệu mới trước.");
    const restored=new Map(undo.models.map(model=>[model.id,model]));for(const model of models) restored.set(model.id,model);
    setSamples([...merged.values()]);setModels([...restored.values()].slice(-200));setSearchRun(previous=>previous??undo.searchRun);setUndo(null);
  };
  return {samples,models,searchRun,setSearchRun,acceptSearch,loaded,storageMessage,addSample,addSamples,addModel,importData,importModel,exportData,clearLab,restoreLab,canUndo:!!undo};
}
