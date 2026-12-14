"use client";
import { policyNow, refreshPolicy } from "@/core/release/client";
import { canPlay } from "@/core/release/policy";

import { useEffect, useRef, useState } from "react";
import type { GameViewProps } from "@/core/game/client";
import { createPairRuntime, usesPairServer } from "@/core/network/pair-runtime";
import { createGameRuntime } from "@/core/game/runtime";
import { gravityInterval, type Action } from "../../logic/engine";
import { duelRules, syncDuelConnections } from "../../logic/versus/rules";
import type { DuelInput, DuelView } from "../../logic/versus/types";
import type {TouchInput} from "../input-sources";
import { bindControls } from "../controls";
import type { Options } from "../options";
import { drawBoard } from "../rendering/board";
import { createDuelPredictor } from "./prediction";

export function useDuel({mode,players,playerId,sessionId,matchId,seed,transport,options,getConnectedPlayers}:GameViewProps<Options>) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const touch=useRef<TouchInput>({press:()=>{},release:()=>{}});
  const [view,setView]=useState<DuelView|null>(null);
  const [stale,setStale]=useState(false);
  const command=useRef<(action:Action | "rematch" | "surrender")=>void>(()=>{});
  const roster=useRef(getConnectedPlayers);
  useEffect(()=>{roster.current=getConnectedPlayers;},[getConnectedPlayers]);

  useEffect(()=>{
    window.scrollTo(0,0);
    let predictor=createDuelPredictor();
    let current:DuelView|null=null;
    let receivedAt=performance.now();
    let stopped=false;
    function onView(next:DuelView){
      if(stopped) return;
      current=next; receivedAt=performance.now();
      predictor.observe(next);
      setView({...next,own:{...next.own},pending:next.pending.map(packet=>({...packet}))});
      if(canvas.current && predictor.state) drawBoard(canvas.current,predictor.state);
    }
    const server=usesPairServer("block-duel",players.length);
    const runtime=server ? createPairRuntime("block-duel",sessionId,matchId,players,playerId,onView,()=>{
      controls.clear();
      predictor=createDuelPredictor();
    }) : createGameRuntime({replaceable: true,
      allowAction: (action, state) => action.type !== "rematch" || canPlay(policyNow(), "block-duel", "online-" + state.players.filter(p => p.disconnectedAt === null).length),
      rules:duelRules,mode,players,playerId,sessionId,matchId,transport,settings:{seed},random:()=>0,onView});
    const playing=()=>!("paused" in runtime && runtime.paused) && current?.phase==="playing" && performance.now()-receivedAt<5000 && predictor.state?.status==="playing";
    const sendInput=(action:Action)=>{
      if(["start","pause","restart"].includes(action) || !playing()) return;
      const message=predictor.input(action as DuelInput);
      if(message) runtime.dispatch(message);
      if(canvas.current && predictor.state) drawBoard(canvas.current,predictor.state);
    };
    const controls=bindControls(options,sendInput,playing,()=>options.sdf==="infinity" ? 1 : gravityInterval(predictor.state!)*1000/options.sdf);
    touch.current={press:controls.press,release:controls.release};
    command.current=async action=>{
      if (action === "rematch" && current) {
        const series = current.series;
        const policy = await refreshPolicy();
        if (stopped || current.series !== series || !canPlay(policy,"block-duel","online-"+current.rematchRequired)) return;
      }
      controls.clear();
      if(document.activeElement instanceof HTMLElement) document.activeElement.blur();
      if((action==="rematch" || action==="surrender") && current) {
        runtime.dispatch({type:action,series:current.series,round:current.round});
      } else sendInput(action==="down" && options.sdf==="infinity" ? "sonic" : action as Action);
      if(!server && mode!=="guest") runtime.publish();
    };
    const ready=()=>{
      if(!current || current.phase==="loading") runtime.dispatch({type:"ready",series:current?.series??1,round:current?.round??1});
    };
    ready();
    let last=performance.now(), accumulator=0, publishAt=0;
    const timer=setInterval(()=>{
      const now=performance.now();
      controls.update(now);
      if(!server && mode!=="guest") {
        if(runtime.state && roster.current) syncDuelConnections(runtime.state,roster.current().map(player=>player.id), count => canPlay(policyNow(), "block-duel", "online-" + count));
        accumulator+=Math.min((now-last)/1000,2);
        while(accumulator>=1/60) {runtime.step(1/60,now);accumulator-=1/60;}
        if(now-publishAt>=(players.length>4 ? 100 : 50)) {runtime.publish();publishAt=now;}
      }
      last=now;
    },16);
    const syncTimer=setInterval(()=>{ready();setStale(!server && mode==="guest" && performance.now()-receivedAt>5000);},500);
    return ()=>{
      stopped=true;
      clearInterval(timer);clearInterval(syncTimer);touch.current={press:()=>{},release:()=>{}};controls.dispose();runtime.dispose();command.current=()=>{};
    };
  },[mode,players,playerId,sessionId,matchId,seed,transport,options]);
  return {view,stale,canvas,command,touch};
}
