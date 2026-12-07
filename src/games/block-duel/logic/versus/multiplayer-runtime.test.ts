import {describe,it,expect} from "vitest";
import {createGameRuntime} from "@/core/game/runtime";
import type {Transport} from "@/core/network/transport";
import {createState} from "../engine";
import {duelRules,syncDuelConnections} from "./rules";
import type {DuelView} from "./types";

describe("ten-client authoritative room",()=>{
  it("routes nine guests' own inputs, automatic attacks, eliminations, result and consensus rematch",()=>{
    const players=Array.from({length:10},(_,seat)=>({id:`p${seat}`,name:`Player ${seat}`,seat}));
    const listeners=players.map(()=>new Set<(raw:unknown)=>void>());
    const connected=new Set(players.map(player=>player.id));
    const queue:Array<()=>void>=[];
    const flush=()=>{let calls=0;while(queue.length) {if(++calls>10000) throw new Error("message loop");queue.shift()!();}};
    const endpoints=players.map((player,index):Transport=>({
      status:"connected",subscribeStatus:()=>()=>{},close:()=>{},
      subscribe:listener=>{listeners[index].add(listener);return ()=>{listeners[index].delete(listener);};},
      send:raw=>{if(index!==0) queue.push(()=>listeners[0].forEach(listener=>listener({...structuredClone(raw) as object,senderId:player.id})));},
      ...(index===0 ? {sendTo:(id:string,raw:unknown)=>{
        const recipient=players.findIndex(player=>player.id===id);
        if(recipient>0 && connected.has(id)) queue.push(()=>listeners[recipient].forEach(listener=>listener(structuredClone(raw))));
      }} : {}),
    }));
    const views:Array<DuelView|null>=players.map(()=>null);
    const common={rules:duelRules,players,matchId:"multi",sessionId:"session",settings:{seed:27},random:()=>0};
    const host=createGameRuntime({...common,mode:"host",playerId:"p0",transport:endpoints[0],onView:view=>{views[0]=structuredClone(view);}});
    const guests=players.slice(1).map((player,index)=>createGameRuntime({...common,mode:"guest",playerId:player.id,transport:endpoints[index+1],onView:view=>{views[index+1]=view;}}));
    const clients=[host,...guests];flush();
    for(const client of clients) client.dispatch({type:"ready",series:1,round:1});flush();
    for(let frame=0;frame<180;frame++) host.step(1/60,frame*1000/60);
    host.publish();flush();expect(views.every(view=>view?.phase==="playing"&&view.opponents.length===9)).toBe(true);
    for(let index=1;index<10;index++) guests[index-1].dispatch({type:"input",series:1,round:1,seq:1,input:index%2===0 ? "left" : "right"});
    flush();host.publish();flush();
    expect(host.state!.players[0].game.active.x).toBe(3);
    for(let index=1;index<10;index++) {expect(views[index]?.ack).toBe(1);expect(views[index]?.own.active.x).toBe(index%2===0 ? 2 : 4);}
    const drill=createState({mode:"practice",seed:1,drill:"t-double"});host.state!.players[0].game.board=drill.board;host.state!.players[0].game.active=drill.active;
    for(const [index,input] of (["sonic","cw","drop"] as const).entries()) host.dispatch({type:"input",series:1,round:1,seq:index+1,input});
    host.publish();flush();expect(views.reduce((sum,view)=>sum+(view?.pending.reduce((n,packet)=>n+packet.rows,0)??0),0)).toBe(4);
    expect(views.filter(view=>view?.pending.length)).toHaveLength(1);
    expect(views[0]?.standings.find(row=>row.player.id==="p0")?.stats.sent).toBe(4);
    expect(views.every(view=>JSON.stringify(view?.standings)===JSON.stringify(views[0]?.standings))).toBe(true);
    connected.delete("p9");syncDuelConnections(host.state!,[...connected]);
    for(let frame=0;frame<301;frame++) host.step(1/60,4000+frame*1000/60);
    host.publish();flush();expect(views[1]?.phase).toBe("playing");expect(views[1]?.alive).toBe(9);
    expect(views[1]?.opponents.find(opponent=>opponent.player.id==="p9")?.withdrawn).toBe(true);
    host.state!.players[0].wins=2;
    for(const actor of host.state!.players.slice(1,9)) actor.game.status="lost";
    host.step(1/60,10000);host.publish();flush();
    expect(views.slice(0,9).every(view=>view?.phase==="finished"&&view.winner==="p0")).toBe(true);
    for(const client of clients.slice(0,9)) client.dispatch({type:"rematch",series:1,round:1});
    flush();host.publish();flush();
    expect(views.slice(0,9).every(view=>view?.series===2&&view.phase==="countdown")).toBe(true);
    expect(host.state!.players[9].withdrawn).toBe(true);
    for(const client of clients) client.dispose();expect(listeners.every(set=>set.size===0)).toBe(true);
  });
});
