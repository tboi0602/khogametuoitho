import {it,expect} from "vitest";
import {newEpisode} from "./environment";
import {copyPlacementState} from "./placement-state";

it("copies every mutable engine branch without sharing state between candidate placements",()=>{
 const state=newEpisode(9011);state.rotation={kick:2,halfTurn:false};state.lastClear={id:1,at:0,lines:2,spin:{kind:"T",mini:false},combo:1,backToBack:1,bonus:true,perfect:false,points:1200};
 const snapshot=structuredClone(state),copy=copyPlacementState(state);
 expect(copy).toEqual(snapshot);
 copy.board[23][0]="G";copy.active.x++;copy.queue.reverse();copy.settings.seed++;
 copy.rotation!.kick++;copy.lastClear!.lines++;copy.lastClear!.spin!.mini=true;
 expect(state).toEqual(snapshot);
 const empty=newEpisode(9012),other=copyPlacementState(empty);expect(other).toEqual(structuredClone(empty));expect(other.rotation).toBeNull();expect(other.lastClear).toBeNull();
});
