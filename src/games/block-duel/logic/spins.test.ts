import { describe, expect, it } from "vitest";
import { act, createState, fits, ghost, HEIGHT, step, type Drill, type State } from "./engine";
import { DRILLS } from "./drills";
import { detectSpin } from "./spins";
import { cells, kicks } from "./pieces";

function setup(drill: Drill) {
  const s = createState({ mode: "practice", seed: 10, drill });
  act(s, "start");
  return s;
}

describe("soft drop, then spin into a double", () => {
  for (const drill of ["t-double", "l-double", "j-double"] as const) {
    for (const soft of ["sonic", "down"] as const) {
      it(`${drill} works with ${soft}, stays unlocked, then clears two lines`, () => {
        const s = setup(drill);
        const landing = ghost(s);
        if (soft === "sonic") act(s, "sonic");
        else for (let row = 0; row < HEIGHT; row++) act(s, "down");
        expect(s.active).toEqual(landing);
        expect(s.pieces).toBe(0);
        step(s, .3);
        act(s, DRILLS[drill].rotation);
        expect(s.grounded).toBe(0);
        const spin = detectSpin(s);
        expect(spin).toEqual({ kind: drill === "t-double" ? "T" : drill === "l-double" ? "L" : "J", mini: drill !== "t-double" });
        act(s, "drop");
        expect(s.lines).toBe(2);
        expect(s.lastClear?.lines).toBe(2);
        expect(s.lastClear?.spin).toEqual(spin);
        expect(s.lastClear?.points).toBe(drill === "t-double" ? 1200 : 400);
        expect(s.pieces).toBe(1);
      });
    }
  }
  it("repeated sonic at the floor preserves the rotation and cannot refresh lock delay", () => {
    const s = setup("t-double");
    act(s, "sonic"); act(s, "cw");
    for (let i = 0; i < 29; i++) { act(s, "sonic"); step(s, 1 / 60); }
    expect(s.pieces).toBe(0);
    act(s, "sonic"); step(s, 1 / 60);
    expect(s.pieces).toBe(1);
    expect(s.lastClear?.spin).toEqual({ kind: "T", mini: false });
  });
  it("does not award a spin for hard dropping before rotating", () => {
    const s = setup("t-double");
    act(s, "drop");
    expect(s.lastClear?.spin).toBeNull();
  });
  it("mirrored T-double accepts counterclockwise rotation",()=>{
    const s=setup("t-double");s.board=s.board.map(row=>[...row].reverse());
    s.active={kind:"T",rotation:3,x:4,y:4};
    act(s,"sonic");act(s,"ccw");act(s,"drop");
    expect(s.lastClear?.lines).toBe(2);expect(s.lastClear?.spin).toEqual({kind:"T",mini:false});
  });
  for(const kind of ["L","J"] as const) {
    it(`${kind} can tuck with a 90-degree downward fifth kick and clear a double`,()=>{
      const s=setup("none");
      s.board[19][3]="J";
      s.board[21]=[null,null,"J",null,"J","J",null,null,null,null];
      s.board[22]=Array.from({length:10},(_,x)=>x===3 ? null : "J");
      s.board[23]=Array.from({length:10},(_,x)=>x===3||x===4 ? null : "J");
      s.active={kind:"L",rotation:0,x:4,y:4};
      if(kind==="J") {s.board=s.board.map(row=>[...row].reverse());s.active={kind:"J",rotation:0,x:3,y:4};}
      act(s,"sonic");act(s,kind==="L" ? "left" : "right");act(s,kind==="L" ? "cw" : "ccw");
      expect(s.rotation?.kick).toBe(4);
      act(s,"drop");expect(s.lastClear?.lines).toBe(2);expect(s.lastClear?.spin).toEqual({kind,mini:true});
    });
  }
  it("uses SRS fifth-test downward kick to enter a roofed T slot", () => {
    const s = setup("none");
    // A T-Spin Triple slot: the 0->R fifth kick shifts left and down two.
    s.board[19][3] = "J";
    s.board[21]=Array.from({length:10},(_,x)=>x===3 ? null : "J");
    s.board[22]=Array.from({length:10},(_,x)=>x===3||x===4 ? null : "J");
    s.board[23]=Array.from({length:10},(_,x)=>x===3 ? null : "J");
    s.active = { kind: "T", rotation: 0, x: 3, y: 19 };
    expect(fits(s, s.active)).toBe(true);
    act(s, "cw");
    expect(s.rotation?.kick).toBe(4);
    expect(s.active).toEqual({ kind: "T", rotation: 1, x: 2, y: 21 });
    expect(detectSpin(s)).toEqual({kind:"T",mini:false});
    act(s,"drop");expect(s.lastClear?.lines).toBe(3);expect(s.lastClear?.points).toBe(1600);
  });
});

describe("rotation fidelity", () => {
  it("SRS+ I uses symmetric kick order (positive board Y downward)", () => {
    expect(kicks("I", 0, 1)).toEqual([[0,0],[1,0],[-2,0],[-2,1],[1,-2]]);
    expect(kicks("I", 0, 3)).toEqual([[0,0],[-1,0],[2,0],[2,1],[-1,-2]]);
  });
  it("direct 180 has six tests only for T/J/L; symmetric pieces get two", () => {
    for (const kind of ["T","J","L"] as const) expect(kicks(kind,1,3)).toEqual([[0,0],[1,0],[1,-2],[1,-1],[0,-2],[0,-1]]);
    for (const kind of ["S","Z","I"] as const) expect(kicks(kind,1,3)).toEqual([[0,0],[1,0]]);
    expect(kicks("O",0,2)).toEqual([[0,0]]);
  });
  it("uses a 180-only horizontal kick rather than two 90s", () => {
    const s = setup("none");
    s.active={kind:"L",rotation:3,x:4,y:21};
    s.board[23][6]="J"; // obstruct the default target
    act(s,"rotate180");
    expect(s.active).toEqual({kind:"L",rotation:1,x:3,y:21});
    expect(s.rotation).toEqual({kick:1,halfTurn:true});
  });
  it("failed rotation preserves the previous valid rotation and lock timer", () => {
    const s=setup("none");
    s.active={kind:"T",rotation:0,x:3,y:10};s.rotation={kick:0,halfTurn:false};
    s.board=s.board.map(row=>row.map(()=>"J"));
    for(const [x,y] of cells("T")) s.board[y+10][x+3]=null;
    const before=structuredClone(s.active);
    const rotation=structuredClone(s.rotation);
    step(s,.2); act(s,"ccw");
    expect(s.active).toEqual(before);
    expect(s.rotation).toEqual(rotation); expect(s.grounded).toBeCloseTo(.2);
  });
  it("every successful rotation leaves four distinct cells in bounds and outside stack",()=>{
    for(const drill of ["none","t-double","l-double","j-double"] as const) {
      const s=setup(drill);
      for(const action of ["sonic","cw","rotate180","ccw","left","sonic","right","rotate180"] as const) {
        act(s,action);
        expect(fits(s,s.active)).toBe(true);
        expect(new Set(cells(s.active.kind,s.active.rotation).map(([x,y])=>`${x+s.active.x},${y+s.active.y}`)).size).toBe(4);
      }
    }
  });
});

describe("spin classification",()=>{
  function cornerState(corners:number[], rotation=0):State {
    const s=setup("none");s.active={kind:"T",x:3,y:18,rotation};s.rotation={kick:0,halfTurn:false};
    const offsets=[[0,0],[2,0],[2,2],[0,2]];
    for(const index of corners) {const [x,y]=offsets[index];s.board[y+18][x+3]="J";}
    return s;
  }
  it("requires a last successful rotation and three corners for normal T recognition",()=>{
    const s=cornerState([0,1,3]);expect(detectSpin(s)).toEqual({kind:"T",mini:false});
    s.rotation=null;expect(detectSpin(s)).toBeNull();
  });
  it("distinguishes front corners, fifth kick upgrade, and 180 test five",()=>{
    const s=cornerState([0,2,3]);expect(detectSpin(s)?.mini).toBe(true);
    s.rotation={kick:4,halfTurn:false};expect(detectSpin(s)?.mini).toBe(false);
    s.rotation={kick:4,halfTurn:true};expect(detectSpin(s)?.mini).toBe(true);
  });
  it("successful translation cancels spin; blocked soft/sonic/hard drop preserves it",()=>{
    const s=setup("t-double");act(s,"sonic");act(s,"cw");
    act(s,"down");act(s,"sonic");expect(detectSpin(s)?.kind).toBe("T");
    const free=setup("none");act(free,"cw");act(free,"left");expect(free.rotation).toBeNull();
    act(free,"cw");act(free,"down");expect(free.rotation).toBeNull();
  });
});
