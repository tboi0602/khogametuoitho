import {it,expect} from "vitest";
import {newEpisode,placements,executePlacement} from "./environment";
import {DEFAULT_SEARCH,rightWellValue,searchRightWell} from "./right-well-search";

it("plans a future I quad with hold and executes only a reachable first move",()=>{
  const state=newEpisode(101);state.active={kind:"O",x:3,y:0,rotation:0};state.held=null;
  state.queue=["T","I","S","Z","J","L","O"];
  for(let y=20;y<24;y++) for(let x=0;x<9;x++) state.board[y][x]="G";
  const before=structuredClone(state),result=searchRightWell(state,{depth:3,width:8});
  expect(result.plannedQuads).toBeGreaterThan(0);expect(result.expanded).toBeGreaterThan(placements(state).length);
  const chosen=placements(state).find(c=>c.id===result.choiceId)!;expect(chosen).toBeDefined();
  const replay=structuredClone(state);executePlacement(replay,chosen.actions);expect(replay).toEqual(chosen.state);
  expect(state).toEqual(before);expect(result).toEqual(searchRightWell(state,{depth:3,width:8}));
});
it("preserves the right well and penalizes blocked access, holes and top-out",()=>{
  const state=newEpisode(201),blocked=structuredClone(state),hole=structuredClone(state);
  blocked.board[23][9]="G";hole.board[20][4]="G";
  expect(rightWellValue(state)).toBeGreaterThan(rightWellValue(blocked));expect(rightWellValue(blocked)).toBeGreaterThan(rightWellValue(hole));
  const result=searchRightWell(state,DEFAULT_SEARCH),chosen=placements(state).find(c=>c.id===result.choiceId)!;
  expect(chosen.state.board.every(row=>!row[9])).toBe(true);
  blocked.status="lost";expect(rightWellValue(blocked)).toBeLessThan(-10000);
});
it("never uses hidden bag or RNG beyond the five visible next pieces",()=>{
  const state=newEpisode(9011),other=structuredClone(state);other.queue=[...state.queue.slice(0,5),"I","I","I"];other.rng=123;
  expect(searchRightWell(state,{depth:4,width:4})).toEqual(searchRightWell(other,{depth:4,width:4}));
});
it("rejects PvP, invalid budgets and weights",()=>{
  const state=newEpisode(201);
  expect(()=>searchRightWell(state,{depth:5,width:8})).toThrow();
  expect(()=>searchRightWell(state,DEFAULT_SEARCH,[NaN])).toThrow();
  state.settings.mode="versus";expect(()=>searchRightWell(state)).toThrow();
});
