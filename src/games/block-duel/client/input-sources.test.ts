import {describe,it,expect} from "vitest";
import {act,createState,type Action} from "../logic/engine";
import {createInputRepeater} from "./input-repeater";
import {createInputSources} from "./input-sources";
import {DEFAULT_OPTIONS} from "./options";
import {DRILLS} from "../logic/drills";

describe("keyboard and multi-pointer input ownership",()=>{
  it("keeps repeating when one of two sources holding left releases",()=>{
    const sent:Action[]=[];
    const repeater=createInputRepeater({...DEFAULT_OPTIONS,das:100,arr:20},a=>sent.push(a),()=>true,()=>50);
    const input=createInputSources(repeater);
    input.press("left","key:ArrowLeft",0);input.press("left","pointer:1",10);
    input.release("key:ArrowLeft");repeater.update(100);
    expect(sent).toEqual(["left","left"]);
    input.release("pointer:1");repeater.update(200);expect(sent).toHaveLength(2);
  });
  it("supports holding soft drop with one finger and rotating/dropping with another",()=>{
    for(const drill of ["t-double","l-double","j-double","z-double"] as const) {
      const s=createState({mode:"practice",seed:1,drill});act(s,"start");
      const repeater=createInputRepeater(DEFAULT_OPTIONS,a=>act(s,a),()=>s.status==="playing",()=>50);
      const input=createInputSources(repeater);
      input.press("down","pointer:1",0);
      input.press(DRILLS[drill].rotation,"pointer:2",10);input.release("pointer:2");
      repeater.update(20);expect(s.pieces).toBe(0);
      input.press("drop","pointer:3",30);expect(s.lastClear?.lines).toBe(2);
      expect(s.lastClear?.spin?.kind).toBe(drill[0].toUpperCase());
    }
  });
  it("ignores repeated pointerdown, and clear stops all held sources and allows reuse",()=>{
    const sent:Action[]=[];
    const repeater=createInputRepeater({...DEFAULT_OPTIONS,sdf:20},a=>sent.push(a),()=>true,()=>50);
    const input=createInputSources(repeater);
    input.press("down","pointer:1",0);input.press("down","pointer:1",10);
    repeater.update(100);expect(sent).toEqual(["down","down","down"]);
    input.clear();repeater.update(500);expect(sent).toHaveLength(3);
    input.release("pointer:1");input.press("down","pointer:1",600);expect(sent).toHaveLength(4);
  });
  it("releasing rotation does not cancel horizontal DAS or a held soft drop",()=>{
    const sent:Action[]=[];
    const repeater=createInputRepeater({...DEFAULT_OPTIONS,das:100,arr:20,sdf:20},a=>sent.push(a),()=>true,()=>50);
    const input=createInputSources(repeater);
    input.press("left","pointer:1",0);input.press("down","pointer:2",0);
    input.press("cw","pointer:3",80);input.release("pointer:3");repeater.update(100);
    expect(sent.filter(a=>a==="left")).toHaveLength(2);expect(sent.filter(a=>a==="down")).toHaveLength(3);
  });
});
