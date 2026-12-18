import { pairCheck } from "./pair-check";
import type { Player } from "../game/contracts";
import { fightSample } from "../diagnostics/monitor";
import { reconnectingSocket } from "./reconnecting-socket";

const GROUP_LIMITS: Record<string, number> = {
  "tien-len": 4,
  "tron-trong-tranh": 6,
  "tank-maze": 10,
  "mist-herd": 10,
  "ve-doan-tu": 10,
};

export function usesPairServer(game:string,count:number) {
  const max = GROUP_LIMITS[game];
  if(process.env.NEXT_PUBLIC_GROUP_SERVER==="1" && max && count>=2 && count<=max) return true;
  return process.env.NEXT_PUBLIC_PAIR_SERVER==="1" && count===2 &&
    game==="caro";
}

export function createPairRuntime<V>(
  game:string, session:string, match:string, players:readonly Player[], playerId:string,
  onView:(view:V)=>void, onPause?:()=>void, group?:{settings:unknown;previous?:unknown}
){
  let repairs=0;
  let link:ReturnType<typeof reconnectingSocket>|undefined;
  let disposed=false, paused=true, round=0, revision=0, seq=0, previous=-1, jitter=0;
  const pending=new Map<number,number>();
  const roster=[...players].sort((a,b)=>a.seat-b.seat).map((p,seat)=>({...p,seat}));
  const seat=roster.findIndex(p=>p.id===playerId);
  const ping=(ms:number|null)=>window.dispatchEvent(new CustomEvent("fight-rtt",{detail:ms}));
  function status(message:string){
    if(disposed) return;
    if(message && !paused){
      onPause?.();
      pending.clear();
    }
    paused=!!message;
    window.dispatchEvent(new CustomEvent("pair-status",{detail:{match,message}}));
  }
  status("Đang chờ người chơi kết nối máy chủ…");
  const key=new TextEncoder().encode(session+"/"+match);
  void crypto.subtle.digest("SHA-256",key).then(hash=>{
    if(disposed) return;
    const id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
    const url=location.origin.replace(/^http/,"ws")+"/api/pair/"+game+"/"+id+"/"+seat;
    link=reconnectingSocket(url,seat,([kind,data])=>{
      if(disposed) return;
      if(kind==="rtt" && typeof data==="number"){
        if(previous>=0) jitter+= (Math.abs(data-previous)-jitter)/8;
        previous=data;
        ping(data);
        fightSample({rtt:data,jitter});
      }
      if(kind!=="snapshot") return;
      const snapshot=data as {revision:number;ack:number;check?:number;round?:number;view:V};
      if(snapshot.revision<=revision) return;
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
      const sent=pending.get(snapshot.ack);
      for(const n of pending.keys()) if(n<=snapshot.ack) pending.delete(n);
      revision=snapshot.revision;
      round=snapshot.round ?? (snapshot.view as {round:number}).round;
      fightSample({revision,...(sent===undefined?{}:{inputDelay:performance.now()-sent})});
      onView(snapshot.view);
    },status,group?{...group,players:roster}:roster);
    // The server announces the first snapshot after all seats join.
  }).catch(()=>status("Không kết nối được máy chủ. Hãy rời trận và thử lại."));
  return {
    state:null,
    get paused(){return paused;},
    dispatch(action:unknown){
      if(disposed || paused || !round || !link) return;
      if(pending.size>=128)pending.delete(seq-127);
      pending.set(++seq,performance.now());
      link.send(["action",seq,round,action]);
    },
    setPlayers(){},
    publish(){},
    step(){},
    dispose(){
      disposed=true;
      link?.close();
      ping(null);
    }
  };
}
