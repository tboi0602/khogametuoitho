import { describe, expect, it } from "vitest";
import { createState } from "./engine";
import { clearLabel, scoreClear } from "./scoring";

describe("solo spin scoring",()=>{
  it("scores T-spin double 1200 then B2B plus combo, preserving B2B across no-clear",()=>{
    const s=createState({mode:"practice",seed:1});
    expect(scoreClear(s,2,{kind:"T",mini:false},false).points).toBe(1200);
    const empty=scoreClear(s,0,null,false);expect(empty.backToBack).toBe(1);expect(empty.combo).toBe(-1);
    const second=scoreClear(s,2,{kind:"T",mini:false},false);expect(second.points).toBe(1800);expect(second.bonus).toBe(true);
    const third=scoreClear(s,4,null,false);expect(third.points).toBe(1250);expect(third.combo).toBe(1);
    const single=scoreClear(s,1,null,false);expect(single.backToBack).toBe(0);expect(single.points).toBe(200);
  });
  it("uses All-Mini+ for an L-double and counts perfect clear bonus",()=>{
    const s=createState({mode:"practice",seed:1});
    const l=scoreClear(s,2,{kind:"L",mini:true},false);expect(l.points).toBe(400);expect(clearLabel(l)).toBe("Mini L-Spin Double");
    expect(scoreClear(s,4,null,true).points).toBe(4750);
  });
});
