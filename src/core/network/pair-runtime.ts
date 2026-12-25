import { matchRoomSeats } from "./connection-options";
import { matchTransport } from "./match-transport";
import { roomConnection } from "./room-connection";
import { pairCheck } from "./pair-check";
import { hasPersistentMatches } from "../../games/connections";
import { noteServerRtt } from "../netcode/echo-delay";
import type { Player } from "../game/contracts";
import { fightSample } from "../diagnostics/monitor";
import { reconnectingSocket, type Wait } from "./reconnecting-socket";
import { seatKey } from "./seat-key";
import { silenceTimeout } from "./reconnect";

export function usesPairServer(game:string,count:number) {
  const max = matchRoomSeats(game);
  if(!max || count<2 || count>max) return false;
  if(matchTransport==="mixed") return roomConnection(game)==="cloud";
  return matchTransport==="preview-groups" || (matchTransport==="preview-pair" && game==="caro");
}

export function createPairRuntime<V>(
  game:string, session:string, match:string, players:readonly Player[], playerId:string,
  onView:(view:V)=>void, onPause?:()=>void, group?:{settings:unknown;previous?:unknown}
){
  let repairs=0;
  let epoch=0;
  let restarting:Promise<boolean>|undefined;
  let settleRestart:((ok:boolean)=>void)|undefined;
  let restartTimer:ReturnType<typeof setTimeout>|undefined;
  function finishRestart(ok:boolean){
    clearTimeout(restartTimer);
    const settle=settleRestart;
    settleRestart=undefined;
    restarting=undefined;
    settle?.(ok);
  }
  let link:ReturnType<typeof reconnectingSocket>|undefined;
  let disposed=false, paused=true, round=0, revision=0, seq=0, previous=-1, jitter=0;
  const pending=new Map<number,number>();
  const roster=[...players].sort((a,b)=>a.seat-b.seat).map((p,seat)=>({...p,seat}));
  const seat=roster.findIndex(p=>p.id===playerId);
  const ping=(ms:number|null)=>window.dispatchEvent(new CustomEvent("fight-rtt",{detail:ms}));
  function status(message:string,wait?:Wait){
    if(disposed) return;
    // Someone else being away does not stop this player's moves.
    const others=!!wait?.seats.length;
    const blocked=!!message && !others;
    if(blocked && !paused){
      onPause?.();
      pending.clear();
    }
    paused=blocked;
    const text=others && game==="ve-doan-tu" ? "" : others
      ? wait!.seats.map(i=>roster[i]?.name ?? "P"+(i+1)).join(", ")+" đang mất kết nối, chỗ vẫn được giữ"
      : message;
    window.dispatchEvent(new CustomEvent("pair-status",{detail:{match,message:text,passing:!!wait}}));
  }
  status("Đang kết nối máy chủ…");
  const key=new TextEncoder().encode(session+"/"+match);
  void Promise.all([crypto.subtle.digest("SHA-256",key),seatKey(session+"/"+match)]).then(([hash,own])=>{
    if(disposed) return;
    const id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
    const url=location.origin.replace(/^http/,"ws")+"/api/pair/"+game+"/"+id+"/"+seat;
    link=reconnectingSocket(url,seat,([kind,data])=>{
      if(disposed) return;
      if(kind==="restart-rejected"){finishRestart(false);return;}
      if(kind==="rtt" && typeof data==="number"){
        if(previous>=0) jitter+= (Math.abs(data-previous)-jitter)/8;
        previous=data;
        noteServerRtt(data);
        ping(data);
        fightSample({rtt:data,jitter});
      }
      if(kind!=="snapshot") return;
      const snapshot=data as {epoch?:number;revision:number;ack:number;check?:number;round?:number;view:V};
      if(snapshot.revision<=revision) return;
      if((snapshot.epoch ?? 0)<epoch) return;
      if((snapshot.epoch ?? 0)>epoch){
        epoch=snapshot.epoch!;
        pending.clear();
        finishRestart(true);
      }
      if(snapshot.check!==undefined && pairCheck(snapshot.view as Parameters<typeof pairCheck>[0])!==snapshot.check){
        repairs++;
        fightSample({repairs});
        if(repairs<3) link?.send(["refresh"]);
        else {
          link?.close();
          status("Hai bàn không đồng bộ. Hãy báo lỗi và rời trận.");
        }
        return;
      }
      if(snapshot.check!==undefined) repairs=0;
      // A page that reloaded into its old seat carries on from the last counted move.
      if(snapshot.ack>seq) seq=snapshot.ack;
      const sent=pending.get(snapshot.ack);
      for(const n of pending.keys()) if(n<=snapshot.ack) pending.delete(n);
      revision=snapshot.revision;
      round=snapshot.round ?? (snapshot.view as {round:number}).round;
      fightSample({revision,...(sent===undefined?{}:{inputDelay:performance.now()-sent})});
      onView(snapshot.view);
    },status,group?{...group,players:roster}:roster,silenceTimeout(game),own);
    // The server announces the first snapshot after all seats join.
  }).catch(()=>status("Không kết nối được máy chủ. Hãy rời trận và thử lại."));
  return {
    state:null,
    get paused(){return paused;},
    dispatch(action:unknown){
      if(disposed || paused || !round || !link) return;
      if(pending.size>=128)pending.delete(seq-127);
      pending.set(++seq,performance.now());
      link.send(["action",seq,round,action,epoch]);
    },
    restart(){
      if(restarting) return restarting;
      if(!hasPersistentMatches(game) || seat!==0 || disposed || paused || !round || !link) return Promise.resolve(false);
      restarting=new Promise<boolean>(resolve=>{settleRestart=resolve;});
      restartTimer=setTimeout(()=>finishRestart(false),10000);
      link.send(["restart",epoch]);
      return restarting;
    },
    setPlayers(){},
    publish(){},
    step(){},
    dispose(){
      disposed=true;
      finishRestart(false);
      link?.close();
      noteServerRtt(undefined);
      ping(null);
    }
  };
}
