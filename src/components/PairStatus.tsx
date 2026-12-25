"use client";
import {useEffect,useState} from "react";
import {ConnectionToast} from "./ConnectionToast";

export function PairStatus({match,exit}:{match:string;exit:()=>void}){
  const [{message,passing},setStatus]=useState({message:"Đang chờ cả hai người kết nối máy chủ…",passing:false});
  useEffect(()=>{
    const update=(event:Event)=>{
      const detail=(event as CustomEvent).detail;
      if(detail.match===match) setStatus({message:detail.message,passing:!!detail.passing});
    };
    window.addEventListener("pair-status",update);
    return ()=>window.removeEventListener("pair-status",update);
  },[match]);
  if(!message) return null;
  // A dropped connection that can still recover never covers the board.
  if(passing) return <ConnectionToast message={message}/>;
  return <aside role="alert" style={{position:"fixed",inset:0,zIndex:8900,background:"#111827db",display:"grid",placeContent:"center",justifyItems:"center",gap:18,color:"white",textAlign:"center",padding:20}}>
    <strong>{message}</strong>
    <button className="button secondary" onClick={exit}>Rời trận</button>
  </aside>;
}
