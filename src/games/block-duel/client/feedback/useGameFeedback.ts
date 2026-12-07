"use client";
import {useEffect,useRef,useState} from "react";
import type {State} from "../../logic/types";
import {BlockAudio} from "../audio/synth";
import {createBoardEffects} from "../rendering/board-effects";
import {detectFeedback,feedbackSnapshot,type FeedbackSnapshot} from "./events";

const SOUND_KEY="kgt-block-duel-sound";
export function useGameFeedback(state:State|null,epoch:string,received=0,pending=0,countdown=0) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const audio=useRef<BlockAudio|null>(null);
  const effects=useRef<ReturnType<typeof createBoardEffects>|null>(null);
  const previous=useRef<FeedbackSnapshot|null>(null);
  const [sound,setSound]=useState(true);
  useEffect(()=>{
    const synth=new BlockAudio();audio.current=synth;
    let enabled=true;try{enabled=localStorage.getItem(SOUND_KEY)!=="off";}catch{}
    synth.setEnabled(enabled);
    // Browser preference is loaded only after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSound(enabled);
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const fx=canvas.current ? createBoardEffects(canvas.current,()=>motion.matches) : null;effects.current=fx;
    const unlock=()=>synth.unlock();
    const hide=()=>{if(document.hidden) {synth.silence();fx?.clear();}};
    const blur=()=>{synth.silence();fx?.clear();};
    window.addEventListener("pointerdown",unlock,{capture:true});window.addEventListener("keydown",unlock,{capture:true});
    document.addEventListener("visibilitychange",hide);window.addEventListener("blur",blur);
    return ()=>{
      window.removeEventListener("pointerdown",unlock,{capture:true});window.removeEventListener("keydown",unlock,{capture:true});
      document.removeEventListener("visibilitychange",hide);window.removeEventListener("blur",blur);
      synth.dispose();fx?.dispose();audio.current=null;effects.current=null;previous.current=null;
    };
  },[]);
  useEffect(()=>{
    if(!state) return;
    const next=feedbackSnapshot(state,epoch,received,pending,countdown);
    const events=detectFeedback(previous.current,next,state);previous.current=next;
    if(document.hidden) return;
    if(state.status==="paused"||state.status==="ready") effects.current?.clear();
    for(const event of events) {audio.current?.play(event.kind,event.power);effects.current?.emit(event);}
  },[state,epoch,received,pending,countdown]);
  const toggleSound=()=>{
    const next=!sound;setSound(next);audio.current?.setEnabled(next);
    if(next) {audio.current?.unlock();audio.current?.play("rotate");}
    try{localStorage.setItem(SOUND_KEY,next ? "on" : "off");}catch{}
  };
  return {canvas,sound,toggleSound};
}
