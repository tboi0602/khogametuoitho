import { DisconnectBudget, Replay, type Outcome } from "../src/core/network/reconnect";
import { FightClock } from "../src/games/bleach-vs-naruto/logic/server-clock";
import { parsePacket } from "../src/games/bleach-vs-naruto/logic/fight-relay";

export interface FightNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}
type Socket = WebSocket & { accept(): void };
declare const WebSocketPair: new () => { 0: WebSocket; 1: Socket };

export function upgradeFight(request: Request, rooms?: FightNamespace) {
  const url = new URL(request.url);
  if (!rooms) return new Response(null, { status: 503 });
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
      request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
  const match = /^\/api\/fight\/([a-f0-9]{64})\/[01]$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 400 });
  return rooms.get(rooms.idFromName(match[1])).fetch(request);
}

// A short-lived Durable Object per random match. No persistent player data.
export class FightRoom {
  private seats=[0,1].map(()=>({
    socket:undefined as Socket|undefined, key:"", replay:new Replay(), ack:0, ping:0
  }));
  private budget=new DisconnectBudget();
  private paired=false;
  private blocked=false;
  private clock=new FightClock();
  private epoch=0;
  private timer?:ReturnType<typeof setTimeout>;
  private beat?:ReturnType<typeof setInterval>;
  private deadline=0;
  private scheduled=0;
  private lastProgress=0;
  private started=Date.now();
  private ended=0;

  fetch(request:Request) {
    const url=new URL(request.url);
    const side=Number(url.pathname.at(-1));
    const seat=this.seats[side];
    const resume=url.searchParams.get("resume")==="1";
    const {0:client,1:socket}=new WebSocketPair();
    socket.accept();
    let authenticated=false, count=0, since=Date.now();
    const reject=()=>socket.close(4003,"Invalid session");
    const timeout=setTimeout(reject,5000);
    const disconnect=()=>{
      clearTimeout(timeout);
      if(seat.socket!==socket) return;
      seat.socket=undefined;
      if(this.paired && !this.ended){
        this.budget.seats[side].missing=true;
        this.update(Date.now());
      }
    };
    socket.addEventListener("close",disconnect);
    socket.addEventListener("error",disconnect);
    socket.addEventListener("message",event=>{
      const now=Date.now();
      if(now-since>=1000){since=now;count=0;}
      if(typeof event.data!=="string" || event.data.length>4096 || ++count>240) return reject();
      let msg;
      try {msg=JSON.parse(event.data);} catch {return reject();}
      if(!Array.isArray(msg)) return reject();
      if(!authenticated){
        clearTimeout(timeout);
        const [kind,key,seq]=msg;
        if(kind!=="hello" || typeof key!=="string" || !/^[a-f0-9-]{36}$/.test(key) ||
            (seat.key ? key!==seat.key : resume || this.paired)) return reject();
        const missed=seat.replay.after(seq);
        if(!missed) return reject();
        if(this.paired) this.update(now);
        if(this.ended){
          socket.send(JSON.stringify(["end",this.budget.result]));
          return socket.close(1000,"Finished");
        }
        authenticated=true;
        const old=seat.socket;
        seat.key=key;
        seat.socket=socket;
        old?.close(4003,"Replaced");
        if(this.paired){
          // A new authenticated socket may arrive before the old TCP close.
          this.budget.seats[side].missing=true;
          this.budget.signal(side,now);
        }
        socket.send(JSON.stringify(["hello",seat.ack]));
        for(const packet of missed) socket.send(packet);
        if(!this.beat) this.beat=setInterval(()=>this.heartbeat(),500);
        if(!this.paired && this.seats.every(s=>s.socket)){
          this.paired=true;
          for(const s of this.budget.seats) s.last=now;
          this.broadcast(["paired",0]);
        }
        this.update(now,true);
        return;
      }
      if(seat.socket!==socket || this.ended) return;
      if(this.paired) this.update(now);
      if(this.ended) return;
      if(msg[0]==="pong" && seat.ping && msg[1]===seat.ping){
        const ms=now-seat.ping;
        seat.ping=0;
        this.clock.seats[side].sample(ms);
        socket.send(JSON.stringify(["rtt",ms]));
        if(this.paired && !this.budget.seats[side].missing) this.budget.signal(side,now);
        return;
      }
      if(!this.paired) return;
      if(msg[0]==="control"){
        const [,id,packet]=msg;
        if(!Number.isSafeInteger(id)||id<1||id>seat.ack+1) return reject();
        if(id>seat.ack){
          if(!parsePacket(packet,!side)) return reject();
          if(packet[0]==="SELECT") this.emit(1-side,["peer",packet]);
          else if(packet[0]==="SYNC" && !side){
            this.resetRound();
            this.broadcast(["reset",++this.epoch,packet]);
          } else return reject();
          seat.ack=id;
        }
        socket.send(JSON.stringify(["ack",seat.ack]));
        return;
      }
      if(this.blocked) return;
      if(msg[0]==="CURSOR" && parsePacket(msg,!side)){
        this.send(1-side,JSON.stringify(["peer",msg]));
        return;
      }
      if(msg[0]!==this.epoch) return;
      const [,kind,frame,value]=msg;
      if(kind==="state") return this.clock.checkpoints.observe(side,frame,value,this.clock.next);
      if(kind!=="input" || !Number.isInteger(frame)||frame<0||frame>65535||
          !Number.isInteger(value)||value<0||value>65535) return;
      if(!this.clock.input(side,frame,value,now,true)) return;
      this.budget.signal(side,now);
      if(!this.timer && this.clock.seats.every(s=>s.ack>=0)){
        this.lastProgress=this.deadline=now;
        this.advance();
      } else if (this.timer && this.clock.seats[side].changes.length) {
        const wake = this.clock.wakeAt(this.deadline,this.lastProgress);
        if (wake < this.scheduled - 1) {
          clearTimeout(this.timer);
          // The input handler is already running. Do not add a timer
          // round trip when the shared frame is eligible immediately.
          if (wake <= now) this.advance();
          else this.schedule(now,wake);
        }
      }
    });
    return new Response(null,{status:101,webSocket:client} as ResponseInit);
  }

  private heartbeat(){
    const now=Date.now();
    if(!this.paired && now-this.started>120000) return this.finish("cancel");
    this.update(now,true);
    if(this.ended) return;
    this.seats.forEach((seat,i)=>{
      if(!seat.socket) return;
      if(!seat.ping || now-seat.ping>=1500){
        seat.ping=now;
        this.send(i,JSON.stringify(["ping",now]));
      }
    });
  }

  private update(now:number, notify=false){
    if(!this.paired || this.ended) return;
    this.budget.check(now);
    if(this.budget.result!==undefined) return this.finish(this.budget.result);
    const paused=this.budget.paused;
    if(paused!==this.blocked){
      this.blocked=paused;
      notify=true;
      this.lastProgress=this.deadline=now;
      for(const seat of this.clock.seats){seat.keys=0;seat.changes.length=0;}
    }
    if(!notify) return;
    const left=this.budget.seats.map((s,i)=>s.missing?this.budget.remaining(i,now):null);
    this.seats.forEach((seat,i)=>{
      if(this.budget.seats[i].missing && seat.socket){
        const socket=seat.socket;
        seat.socket=undefined;
        socket.close(4001,"Silent");
      } else{
        this.send(i,JSON.stringify(["status",left,this.budget.seats[i].left]));
      }
    });
  }

  private schedule(now:number, wake:number){
    this.scheduled=wake;
    this.timer=setTimeout(this.advance,Math.max(1,Math.ceil(wake-now)));
  }

  private advance=()=>{
    const now=Date.now();
    this.update(now);
    if(this.ended) return;
    const early = now < this.deadline;
    if (early) {
      // Another player's edge may have arrived after we armed this timer.
      const wake = this.blocked ? this.deadline : this.clock.wakeAt(this.deadline,this.lastProgress);
      if (wake > now) return this.schedule(now,wake);
    }
    if(!this.blocked){
      const pair=this.clock.tick(now);
      if(pair){
        this.lastProgress=now;
        this.broadcast(["tick",this.epoch,pair.frame,pair.one,pair.two,...pair.state]);
      } else if (early) {
        return this.schedule(now,this.deadline);
      } else if(now-this.lastProgress>12000) return this.finish("cancel");
    }
    this.deadline=Math.max(now,this.deadline+1000/30);
    this.schedule(now,this.deadline);
  };

  private send(side:number,data:string){
    const socket=this.seats[side].socket;
    if(socket?.readyState===1) socket.send(data);
  }
  private emit(side:number,packet:unknown[]){
    this.send(side,this.seats[side].replay.add(packet));
  }
  private broadcast(packet:unknown[]){
    this.emit(0,packet);
    this.emit(1,packet);
  }
  private resetRound(){
    clearTimeout(this.timer);
    this.timer=undefined;
    this.clock.reset();
  }
  private finish(result:Outcome){
    this.ended=Date.now();
    this.budget.result=result;
    this.resetRound();
    clearInterval(this.beat);
    this.seats.forEach((seat,i)=>{
      this.send(i,JSON.stringify(["end",result]));
      seat.socket?.close(1000,"Finished");
    });
  }
}
