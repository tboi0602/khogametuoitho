import {describe,it,expect} from "vitest";
import {createGameRuntime} from "@/core/game/runtime";
import type {Transport} from "@/core/network/transport";
import {createState} from "../engine";
import {duelRules} from "./rules";
import type {DuelView} from "./types";

function wire() {
  const hostListeners=new Set<(raw:unknown)=>void>(),guestListeners=new Set<(raw:unknown)=>void>();
  const queue:Array<()=>void>=[];
  const base={status:"connected" as const,subscribeStatus:()=>()=>{},close:()=>{}};
  const host:Transport={...base,
    send:()=>{},sendTo:(id,raw)=>{if(id==="guest") queue.push(()=>guestListeners.forEach(listener=>listener(structuredClone(raw))));},
    subscribe:listener=>{hostListeners.add(listener);return ()=>{hostListeners.delete(listener);};},
  };
  const guest:Transport={...base,
    send:raw=>queue.push(()=>hostListeners.forEach(listener=>listener({...structuredClone(raw) as object,senderId:"guest"}))),
    subscribe:listener=>{guestListeners.add(listener);return ()=>{guestListeners.delete(listener);};},
  };
  return {host,guest,flush:()=>{let count=0;while(queue.length) {if(++count>1000) throw new Error("Message loop");queue.shift()!();}},listeners:()=>hostListeners.size+guestListeners.size};
}

describe("authoritative two-client duel runtime",()=>{
  it("syncs guest inputs, attacks, result and rematch without cross-controlling boards",()=>{
    const net=wire();const views:{host?:DuelView;guest?:DuelView}={};
    const common={rules:duelRules,players:[{id:"host",name:"Host",seat:0},{id:"guest",name:"Guest",seat:1}],matchId:"m",sessionId:"s",settings:{seed:10},random:()=>0};
    const host=createGameRuntime({...common,mode:"host",playerId:"host",transport:net.host,onView:view=>{views.host=structuredClone(view);}});
    const guest=createGameRuntime({...common,mode:"guest",playerId:"guest",transport:net.guest,onView:view=>{views.guest=view;}});
    net.flush();expect(views.guest?.phase).toBe("loading");expect(guest.state).toBeNull();
    host.dispatch({type:"ready",series:1,round:1});guest.dispatch({type:"ready",series:1,round:1});net.flush();
    for(let i=0;i<180;i++) host.step(1/60,i*1000/60);
    host.publish();net.flush();expect(views.guest?.phase).toBe("playing");
    guest.dispatch({type:"input",series:1,round:1,seq:1,input:"left"});net.flush();host.publish();net.flush();
    expect(views.guest?.own.active.x).toBe(2);expect(host.state?.players[0].game.active.x).toBe(3);expect(views.guest?.ack).toBe(1);
    const drill=createState({mode:"practice",seed:1,drill:"t-double"});
    const own=host.state!.players[0].game;own.board=drill.board;own.active=drill.active;
    ["sonic","cw","drop"].forEach((input,index)=>host.dispatch({type:"input",series:1,round:1,seq:index+1,input:input as "sonic"|"cw"|"drop"}));
    host.publish();net.flush();expect(views.guest?.pending[0].rows).toBe(4);
    for(let i=0;i<66;i++) host.step(1/60,4000+i*1000/60);
    guest.dispatch({type:"input",series:1,round:1,seq:2,input:"drop"});net.flush();host.publish();net.flush();
    expect(views.guest?.received).toBe(4);expect(views.guest?.own.board.flat()).toContain("G");
    guest.dispatch({type:"surrender",series:1,round:1});net.flush();host.publish();net.flush();
    expect(views.host?.winner).toBe("host");expect(views.guest?.winner).toBe("host");expect(views.guest?.phase).toBe("finished");
    host.dispatch({type:"rematch",series:1,round:1});guest.dispatch({type:"rematch",series:1,round:1});net.flush();host.publish();net.flush();
    expect(views.guest?.series).toBe(2);expect(views.host?.phase).toBe("countdown");expect(views.guest?.wins).toBe(0);
    host.dispose();guest.dispose();expect(net.listeners()).toBe(0);
  });
});
