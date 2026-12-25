import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import { ABANDONED_MS } from "../../../cloudflare/group-budget";
import type { GroupMatch, GroupGame } from "../../../cloudflare/group-match";

type Snapshot={epoch:number;round:number;view:ReturnType<GroupMatch["view"]>};
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});

it.each([
  ["tien-len",2],["tien-len",4],["mist-herd",2],["mist-herd",10],
  ["tron-trong-tranh",2],["tron-trong-tranh",6],
] as const)("keeps %s sockets for %i players across ten matches",(game:GroupGame,count:number)=>{
  vi.useFakeTimers();vi.setSystemTime(10000);
  const sockets:Socket[]=[];
  class Socket{
    readyState=1;
    last?:Snapshot;
    messages=0;
    rejected=0;
    handlers=new Map<string,(e:{data:string})=>void>();
    accept(){}
    addEventListener(name:string,fn:(e:{data:string})=>void){this.handlers.set(name,fn);}
    close(){this.readyState=3;this.handlers.get("close")?.({data:""});}
    input(packet:unknown[]){this.handlers.get("message")?.({data:JSON.stringify(packet)});}
    send(raw:string){
      const [kind,data]=JSON.parse(raw);
      if(kind==="ping")this.input(["pong",data]);
      if(kind==="snapshot"){this.last=data;this.messages++;}
      if(kind==="restart-rejected")this.rejected++;
    }
  }
  vi.stubGlobal("WebSocketPair",class{0={};1=new Socket();constructor(){sockets.push(this[1]);}});
  vi.stubGlobal("Response",class{});
  const room=new PairRoom();
  const players=Array.from({length:count},(_,seat)=>({id:`p${seat}`,name:`P${seat}`,seat}));
  const keys=players.map(()=>crypto.randomUUID());
  const settings={white:"off",seconds:5,hide:30,seek:30,timers:{hide:1,day:10,night:5},rows:Array.from({length:9},()=>({hunters:1,npc:0}))};
  for(const p of players){
    room.fetch(new Request(`https://test.org/api/pair/${game}/match/${p.seat}?seats=${count}`));
    sockets[p.seat].input(["hello",keys[p.seat],0,{players,settings}]);
  }
  const seq=players.map(()=>0);
  function action(side:number,payload:unknown,epoch=sockets[side].last!.epoch){
    sockets[side].input(["action",++seq[side],sockets[side].last!.round,payload,epoch]);
  }
  function ended(){
    const v=sockets[0].last!.view;
    return "match" in v ? !!v.match.result : "winner" in v ? !!v.winner : "phase" in v && v.phase==="end";
  }
  sockets[0].input(["restart",0]);expect(sockets[0].rejected).toBe(1);
  for(let epoch=0;epoch<10;epoch++){
    for(let tick=0;tick<3000 && !ended();tick++)vi.advanceTimersByTime(1000);
    expect(ended()).toBe(true);
    const before=sockets[0].last!;
    sockets[1].input(["restart",epoch]);
    expect(sockets[0].last!.epoch).toBe(epoch);
    if(game!=="tien-len"){
      sockets[0].input(["restart",epoch]);
      expect(sockets[0].last!.epoch).toBe(epoch); // Votes are enforced by server.
      for(let side=0;side<count;side++)action(side,game==="mist-herd"
        ? {yaw:0,forward:0,side:0,run:false,use:false,call:false,vote:true}: {type:"again"});
    }
    if(epoch===4){
      sockets[1].close();
      room.fetch(new Request(`https://test.org/api/pair/${game}/match/1?seats=${count}&resume=1`));
      const resumed=sockets.pop()!;
      sockets[1]=resumed;
      resumed.input(["hello",keys[1],0,{players,settings}]);
      expect(resumed.readyState).toBe(1);
      expect(resumed.last!.epoch).toBe(epoch);
      expect(ended()).toBe(true);
    }
    sockets[0].input(["restart",epoch]);
    expect(sockets.every(s=>s.last!.epoch===epoch+1 && s.readyState===1)).toBe(true);
    expect(ended()).toBe(false);
    const next=sockets[0].last!.view;
    if("match" in next && "match" in before.view){
      expect(next.match.number).toBe(before.view.match.number+1);
      expect(next.match.hand).toHaveLength(13);
      expect(next.match.turn).toBe(before.view.match.result!.winner);
      expect(next.match.players.every(p=>!("hand" in p))).toBe(true);
    }else if("rematch" in next){
      expect(next.rematch.count).toBe(0);expect(next.winner).toBeNull();
    }else if("again" in next){
      expect(next.again).toEqual([]);expect(next.loungeRequested).toBe(false);expect(next.phase).toBe("lobby");
    }
    const messages=sockets[0].messages;
    action(0,game==="mist-herd" ? {yaw:0,forward:0,side:0,run:false,use:false,call:false,vote:true}: {type:"again"},epoch);
    expect(sockets[0].messages).toBe(messages);
    sockets[0].input(["restart",epoch]); // Duplicate request must not create another match.
    expect(sockets[0].last!.epoch).toBe(epoch+1);
  }
  expect(sockets).toHaveLength(count);
  sockets.forEach(s=>s.close());
  // The room waits a while for its players before it is cleared away.
  vi.advanceTimersByTime(ABANDONED_MS+30000);
  expect(vi.getTimerCount()).toBe(0);
},60000);
