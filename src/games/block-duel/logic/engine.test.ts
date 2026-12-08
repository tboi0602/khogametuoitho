import {describe,it,expect} from "vitest";
import {act,createState,fits,ghost,HIDDEN,HEIGHT,step} from "./engine";
import {cells,KINDS} from "./pieces";
import {blockRules} from "./rules";

describe("Block Duel solo rules",()=>{
  it("spawns every kind fully inside the visible board",()=>{
    for(let seed=0;seed<40;seed++) {
      const s=createState({mode:"sprint",seed});
      expect(cells(s.active.kind).every(([,y])=>y+s.active.y>=HIDDEN)).toBe(true);
    }
  });
  it("replays identically from a seed and supplies each kind once per bag",()=>{
    const a=createState({mode:"practice",seed:42});
    const b=createState({mode:"practice",seed:42});
    expect(new Set([a.active.kind,...a.queue.slice(0,6)])).toEqual(new Set(KINDS));
    for(const action of ["start","left","cw","drop","hold","drop","right","drop"] as const) {act(a,action);act(b,action);}
    for(let i=0;i<180;i++) {step(a,1/60);step(b,1/60);}
    expect(a).toEqual(b);
  });
  it("does not advance before start or during pause",()=>{
    const s=createState({mode:"sprint",seed:1});
    step(s,1);expect(s.elapsed).toBe(0);
    act(s,"start");step(s,1/60);act(s,"pause");
    const paused=structuredClone(s);step(s,1);act(s,"drop");expect(s).toEqual(paused);
    act(s,"start");step(s,1/60);expect(s.elapsed).toBeGreaterThan(paused.elapsed);
  });
  it("holds once per piece and resets hold after locking",()=>{
    const s=createState({mode:"practice",seed:9});act(s,"start");
    const first=s.active.kind;act(s,"hold");expect(s.held).toBe(first);
    const next=s.active.kind;act(s,"hold");expect(s.active.kind).toBe(next);
    act(s,"drop");expect(s.heldUsed).toBe(false);
    act(s,"hold");expect(s.active.kind).toBe(first);expect(s.active.rotation).toBe(0);
  });
  it("ghost is a legal landing and hard drop locks exactly there",()=>{
    const s=createState({mode:"practice",seed:2});act(s,"start");
    const landing=ghost(s);expect(fits(s,landing)).toBe(true);expect(fits(s,{...landing,y:landing.y+1})).toBe(false);
    const points=cells(landing.kind,landing.rotation).map(([x,y])=>[x+landing.x,y+landing.y]);
    act(s,"drop");for(const [x,y] of points) expect(s.board[y][x]).toBe(landing.kind);
    expect(s.pieces).toBe(1);
  });
  it("clears four rows, preserves board dimensions and finishes sprint at 40",()=>{
    const s=createState({mode:"sprint",seed:1});act(s,"start");s.lines=36;
    for(let y=HEIGHT-4;y<HEIGHT;y++) s.board[y]=Array.from({length:10},(_,x)=>x===4 ? null : "J");
    s.active={kind:"I",rotation:1,x:2,y:HIDDEN};act(s,"drop");
    expect(s.lines).toBe(40);expect(s.status).toBe("won");expect(s.board).toHaveLength(HEIGHT);expect(s.board.flat().filter(Boolean)).toHaveLength(0);
  });
  it("uses I wall kicks when rotating out of the left wall",()=>{
    const s=createState({mode:"practice",seed:1});act(s,"start");
    s.active={kind:"I",rotation:1,x:-2,y:8};expect(fits(s,s.active)).toBe(true);
    act(s,"ccw");expect(s.active.rotation).toBe(0);expect(s.active.x).toBe(0);expect(fits(s,s.active)).toBe(true);
  });
  it("allows 500ms of grounded adjustment before automatic locking",()=>{
    const s=createState({mode:"practice",seed:1});act(s,"start");s.active=ghost(s);
    step(s,.49);expect(s.pieces).toBe(0);step(s,.02);expect(s.pieces).toBe(1);
  });
  it("stops at lock out and can restart to the identical initial seed",()=>{
    const s=createState({mode:"practice",seed:17});act(s,"start");
    s.board[HIDDEN].fill("Z");s.active={kind:"O",rotation:0,x:3,y:HIDDEN-2};
    act(s,"drop");expect(s.status).toBe("lost");
    act(s,"restart");expect(s).toEqual(createState({mode:"practice",seed:17}));
  });
  it("validates runtime actions and rejects input from another player",()=>{
    const s=blockRules.create({matchId:"solo",players:[{id:"p1",seat:0,name:"P1"}],settings:{mode:"practice",seed:1},random:()=>0});
    expect(blockRules.parseAction({type:"drop"})).toBeNull();
    expect(blockRules.apply(s,"other","start",0)).toBe(false);expect(s.game.status).toBe("ready");
    blockRules.apply(s,"p1","start",0);expect(s.game.status).toBe("playing");
  });
});
