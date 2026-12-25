import { GroupBudget } from "./group-budget";
import { matchRoomSeats } from "../src/core/network/connection-options";
import { hasPersistentMatches, isTurnGame } from "../src/games/connections";
import { GroupMatch, groupSettings, type GroupGame } from "./group-match";
import { pairCheck } from "../src/core/network/pair-check";
import { silenceTimeout, type Outcome } from "../src/core/network/reconnect";
import type { FightNamespace } from "./fight-room";
import { PairMatch, parseRoster, type PairGame } from "./pair-match";

type Socket=WebSocket & {accept():void};
declare const WebSocketPair:new()=>{0:WebSocket;1:Socket};

export function upgradePair(request:Request, rooms:FightNamespace, groups=false) {
  const url=new URL(request.url);
  const match=groups ? /^\/api\/pair\/([a-z0-9-]+)\/([a-f0-9]{64})\/([0-9])$/.exec(url.pathname) : /^\/api\/pair\/(caro)\/([a-f0-9]{64})\/([01])$/.exec(url.pathname);
  if(!match || request.headers.get("Origin")!==url.origin ||
      request.headers.get("Upgrade")?.toLowerCase()!=="websocket") return new Response(null,{status:403});
  // Only games registered with a match room in the catalog get one.
  const maxSeats = groups ? matchRoomSeats(match[1]) : 2;
  if (Number(match[3]) >= maxSeats) return new Response(null, { status: 403 });
  const room=rooms.get(rooms.idFromName(match[1]+"/"+match[2]));
  url.searchParams.set("seats", String(maxSeats));
  return room.fetch(new Request(url,request));
}

// After this long the match starts without whoever has not connected.
const START_WAIT_MS = 10_000;

function matchBudget(game:string, count:number) {
  return new GroupBudget(count,silenceTimeout(game));
}

export class PairRoom {
  private seats=[0,1].map(()=>({key:"",socket:undefined as Socket|undefined,ping:0,ack:0}));
  private budget=new GroupBudget(2);
  private begin?:(now:number)=>void;
  private match?:PairMatch|GroupMatch;
  private previous?:{number:number;winner:string};
  private revision=0;
  private lastPublished=0;
  private last=0;
  private created=Date.now();
  private loop?:ReturnType<typeof setInterval>;
  private beat?:ReturnType<typeof setInterval>;
  private pingRetryMs=1500;
  private ended?:Outcome|"complete";
  private roster="";
  private epoch=0;
  private matchSettings:unknown;

  fetch(request:Request) {
    const url=new URL(request.url);
    const [,,,game,id,index]=url.pathname.split("/");
    const side=Number(index);
    const max=Math.max(2,Math.min(10,Number(url.searchParams.get("seats"))||2));
    const grouped=game!=="caro";
    let seat=this.seats[side];
    const {0:client,1:socket}=new WebSocketPair();
    socket.accept();
    const reject=()=>socket.close(4003,"Session rejected");
    const timeout=setTimeout(reject,5000);
    let joined=false, count=0, since=Date.now();
    const disconnect=()=>{
      clearTimeout(timeout);
      if(seat?.socket!==socket) return;
      seat.socket=undefined;
      if(!this.match || this.ended!==undefined) return;
      this.budget.seats[side].missing=true;
      this.check(Date.now(),true);
    };
    socket.addEventListener("close",disconnect);
    socket.addEventListener("error",disconnect);
    socket.addEventListener("message",event=>{
      const now=Date.now();
      if(now-since>=1000){count=0;since=now;}
      if(typeof event.data!=="string" || event.data.length>24576 || ++count>160) return reject();
      let msg;
      try {msg=JSON.parse(event.data);} catch {return reject();}
      if(!Array.isArray(msg)) return reject();
      if(!joined){
        clearTimeout(timeout);
        const [kind,key,,meta]=msg;
        const players=parseRoster(grouped?meta?.players:meta,max);
        const settings=grouped?groupSettings(game as GroupGame,meta?.settings):null;
        const roster=JSON.stringify([players,settings]);
        if(kind!=="hello" || !players || side>=players.length || typeof key!=="string" || !/^[a-f0-9-]{36}$/.test(key) ||
           (this.roster && this.roster!==roster) ||
           (seat?.key ? key!==seat.key : url.searchParams.has("resume"))) return reject();
        if(!this.roster){
          while(this.seats.length<players.length)this.seats.push({key:"",socket:undefined,ping:0,ack:0});
          this.budget=matchBudget(game,players.length);
          // Keep a slow player's ping valid until the room checks for silence.
          this.pingRetryMs=silenceTimeout(game) ?? 1500;
        }
        if(!this.match && side===0 && game==="tien-len" && Number.isSafeInteger(meta.previous?.number) &&
           meta.previous.number>0 && meta.previous.number<100000 && typeof meta.previous.winner==="string" && players.some(p=>p.id===meta.previous.winner))
          this.previous={number:meta.previous.number,winner:meta.previous.winner};
        seat=this.seats[side];
        this.check(now);
        if(this.ended!==undefined){
          socket.send(JSON.stringify([this.ended==="complete"?"complete":"end",this.ended]));
          return socket.close(1000,"Finished");
        }
        joined=true;
        this.roster=roster;
        const old=seat.socket;
        seat.socket=socket;
        seat.key=key;
        seat.ping=0;
        old?.close(4003,"Replaced");
        this.send(side,["hello",0]);
        if(!this.beat) this.beat=setInterval(()=>this.heartbeat(),500);
        this.begin??=(at:number)=>{
          const absent=players.flatMap((_,i)=>this.seats[i].socket ? [] : [i]);
          this.match=grouped ? new GroupMatch(game as GroupGame,players,id,settings,this.previous,undefined,undefined,absent) : new PairMatch(game as PairGame,players,id);
          if(hasPersistentMatches(game)) this.matchSettings=settings;
          this.last=at;
          this.budget.seats.forEach((s,i)=>{s.last=at;s.missing=absent.includes(i);});
          if(game!=="caro") this.loop=setInterval(()=>this.step(),isTurnGame(game)?250:50);
        };
        // Drawing seats are reserved in the lobby. Start on the first hello and
        // let slower seats join the current turn from their own snapshot.
        if(!this.match && (game==="ve-doan-tu" || this.seats.every(s=>s.socket))) this.begin(now);
        else if(this.match){
          this.budget.seats[side].missing=true;
          this.budget.signal(side,now);
        }
        this.check(now,true);
        this.publish();
        return;
      }
      if(socket!==seat.socket || this.ended!==undefined) return;
      this.check(now);
      if(socket!==seat.socket || this.ended!==undefined) return;
      if(msg[0]==="restart" && hasPersistentMatches(game)){
        if(side!==0 || !Number.isSafeInteger(msg[1]) || !(this.match instanceof GroupMatch)) return;
        // A retry after a committed transition returns the current epoch only.
        if(msg[1]<this.epoch){this.publish();return;}
        if(msg[1]!==this.epoch || !this.match.canRestart){
          this.send(side,["restart-rejected"]);return;
        }
        const players=this.match.players;
        const absent=players.flatMap((_,i)=>this.seats[i].socket && !this.budget.seats[i].missing ? [] : [i]);
        this.match=this.match.next(id+":"+(++this.epoch),this.matchSettings,absent);
        this.budget=matchBudget(game,players.length);
        this.budget.seats.forEach((s,i)=>{s.last=now;s.missing=absent.includes(i);});
        this.last=now;
        this.check(now,true);
        this.publish();
        return;
      }
      if(msg[0]==="pong" && seat.ping && seat.ping===msg[1]){
        this.send(side,["rtt",now-seat.ping]);
        seat.ping=0;
        if(this.match) this.budget.signal(side,now);
        return;
      }
      if(msg[0]==="refresh" && this.match instanceof PairMatch && this.seats.length===2 && !this.budget.seats[side].missing){
        this.publish();
        return;
      }
      const [,seq,round,action]=msg;
      // Old clients work in the initial match only. Every later match requires
      // its epoch, even when its turn/round numbers happen to be identical.
      if(hasPersistentMatches(game) && (msg[4] ?? 0)!==this.epoch) return;
      if(!this.match || this.budget.seats[side].missing || msg[0]!=="action" ||
         !Number.isSafeInteger(seq) || seq<=seat.ack || !Number.isSafeInteger(round)) return;
      seat.ack=seq;
      const series=this.match.series;
      const changed=this.match.apply(side,action,round,now);
      if(changed){
        this.budget.signal(side,now);
        if(series!==this.match.series){
          this.last=now;
          this.check(now,true);
        }
      }
      // Drawing ACKs update delivery cursors only. Broadcasting them creates
      // an ACK/snapshot feedback loop between players.
      if(game==="caro" || game==="tien-len" || (game==="ve-doan-tu" && changed)) this.publish();
      // The realtime loop stops at the results screen, so send room votes here.
      if((game==="tron-trong-tranh" || game==="mist-herd") && this.match.finished && changed) this.publish();
    });
    return new Response(null,{status:101,webSocket:client} as ResponseInit);
  }

  private check(now:number,notify=false){
    if(!this.match || this.ended!==undefined) return;
    this.budget.check(now);
    if(this.budget.result!==undefined) return this.finish(this.match.finished ? "complete" : this.budget.result);
    if(this.match instanceof GroupMatch){
      for(const [i,s] of this.budget.seats.entries())this.match.connection(i,s.missing);
    }
    if(!notify && !this.budget.seats.some((s,i)=>s.missing && this.seats[i].socket)) return;
    const left=this.budget.seats.map(()=>null);
    const away=this.budget.seats.flatMap((s,i)=>s.missing ? [i] : []);
    this.seats.forEach((seat,i)=>{
      if(this.budget.seats[i].missing && seat.socket){
        const socket=seat.socket;
        seat.socket=undefined;
        socket.close(4001,"Silent");
      } else this.send(i,["status",left,this.budget.seats[i].left,away]);
    });
  }

  private heartbeat(){
    const now=Date.now();
    if(!this.match && this.seats.filter(s=>s.socket).length>1 && now-this.created>START_WAIT_MS){
      this.begin?.(now);
      this.check(now,true);
      this.publish();
    }
    if(!this.match && now-this.created>60000) return this.finish("cancel");
    this.check(now,true);
    if(this.ended!==undefined) return;
    this.seats.forEach((s,i)=>{
      if(s.socket && (!s.ping || now-s.ping>=this.pingRetryMs)){
        s.ping=now;
        this.send(i,["ping",now]);
      }
    });
  }

  private step(){
    const now=Date.now();
    this.check(now);
    const elapsed=now-this.last;
    this.last=now;
    if(!this.match || this.match.finished || this.ended!==undefined) return;
    if(this.match instanceof GroupMatch){
      const changed=this.match.step(elapsed);
      // Keep deadlines at 250 ms, but only refresh an idle drawing board once
      // a second. Real actions and phase transitions still publish immediately.
      if(this.match.game==="ve-doan-tu" && !changed && now-this.lastPublished<1000) return;
    }
    this.publish();
  }
  private publish(){
    if(!this.match || this.ended!==undefined) return;
    this.lastPublished=Date.now();
    this.revision++;

    const check=this.match instanceof PairMatch && this.seats.length===2 ? pairCheck(this.match.view(0)) : undefined;
    for(const i of this.seats.keys()) if(this.seats[i].socket) this.send(i,["snapshot",{epoch:this.epoch,round:this.match.round,
      revision:this.revision,ack:this.seats[i].ack,check,view:this.match.view(i)
    }]);
  }
  private send(side:number,packet:unknown[]){
    const socket=this.seats[side].socket;
    if(socket?.readyState===1) socket.send(JSON.stringify(packet));
  }
  private finish(result:Outcome|"complete"){
    this.ended=result;
    clearInterval(this.loop);
    clearInterval(this.beat);
    this.seats.forEach((s,i)=>{
      this.send(i,[result==="complete"?"complete":"end",result]);
      s.socket?.close(1000,"Finished");
    });
  }
}
