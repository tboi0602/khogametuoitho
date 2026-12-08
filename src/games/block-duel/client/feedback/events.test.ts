import {describe,it,expect} from "vitest";
import {act,createState} from "../../logic/engine";
import {detectFeedback,feedbackSnapshot} from "./events";

describe("presentation events from authoritative state",()=>{
  it("does not play historical events on mount, resync, restart or a new round",()=>{
    const s=createState({mode:"practice",seed:1});act(s,"start");
    const a=feedbackSnapshot(s,"1");
    expect(detectFeedback(null,a,s)).toEqual([]);
    act(s,"drop");const b=feedbackSnapshot(s,"1");
    expect(detectFeedback(a,b,s).map(e=>e.kind)).toEqual(["lock"]);
    expect(detectFeedback(b,b,s)).toEqual([]);
    expect(detectFeedback(b,feedbackSnapshot(s,"2"),s)).toEqual([]);
    const old={...b,elapsed:10};expect(detectFeedback(old,b,s)).toEqual([]);
  });
  it("differentiates rotate, movement, hold and start without gravity noise",()=>{
    const s=createState({mode:"practice",seed:1});let before=feedbackSnapshot(s,"1");
    for(const [action,kind] of [["start","start"],["left","move"],["cw","rotate"],["hold","hold"]] as const) {
      act(s,action);const after=feedbackSnapshot(s,"1");
      expect(detectFeedback(before,after,s).map(e=>e.kind)).toEqual([kind]);before=after;
    }
    s.active.y++;expect(detectFeedback(before,feedbackSnapshot(s,"1"),s)).toEqual([]);
  });
  it("identifies a real T-double and captures drop landing points without changing gameplay",()=>{
    const s=createState({mode:"practice",seed:1,drill:"t-double"});act(s,"start");act(s,"sonic");act(s,"cw");
    const before=feedbackSnapshot(s,"1");act(s,"drop");
    const stateBefore=structuredClone(s);const events=detectFeedback(before,feedbackSnapshot(s,"1"),s);
    expect(events.map(e=>e.kind)).toEqual(["spin"]);expect(events[0].points).toHaveLength(4);
    expect(s).toEqual(stateBefore);
  });
  it("uses counters for incoming garbage and emits win/loss just once",()=>{
    const s=createState({mode:"practice",seed:1});act(s,"start");
    const before=feedbackSnapshot(s,"1",0,0);
    const next=feedbackSnapshot(s,"1",0,10);
    expect(detectFeedback(before,next,s)).toMatchObject([{kind:"garbage",power:10}]);
    expect(detectFeedback(next,next,s)).toEqual([]);
    s.status="won";expect(detectFeedback(next,feedbackSnapshot(s,"1",0,10),s).map(e=>e.kind)).toEqual(["win"]);
    s.status="lost";expect(detectFeedback(next,feedbackSnapshot(s,"1",0,10),s).map(e=>e.kind)).toEqual(["lose"]);
  });
  it("countdown ticks are keyed to whole seconds, not snapshot frequency",()=>{
    const s=createState({mode:"versus",seed:1});const before=feedbackSnapshot(s,"1",0,0,3);
    expect(detectFeedback(before,before,s)).toEqual([]);
    expect(detectFeedback(before,feedbackSnapshot(s,"1",0,0,2),s).map(e=>e.kind)).toEqual(["countdown"]);
  });
});
