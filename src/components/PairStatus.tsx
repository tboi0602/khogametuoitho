"use client";
import {useEffect,useState} from "react";

export function PairStatus({match,exit}:{match:string;exit:()=>void}){
  const [message,setMessage]=useState("Đang chờ cả hai người kết nối máy chủ…");
  useEffect(()=>{
    const update=(event:Event)=>{
      const detail=(event as CustomEvent).detail;
      if(detail.match===match) setMessage(detail.message);
    };
    window.addEventListener("pair-status",update);
    return ()=>window.removeEventListener("pair-status",update);
  },[match]);
  if(!message) return null;
  return <aside role="alert" style={{position:"fixed",inset:0,zIndex:8900,background:"#111827db",display:"grid",placeContent:"center",justifyItems:"center",gap:18,color:"white",textAlign:"center",padding:20}}>
    <strong>{message}</strong>
    <button className="button secondary" onClick={exit}>Rời trận</button>
  </aside>;
}
