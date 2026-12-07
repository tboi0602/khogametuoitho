import {describe,it,expect} from "vitest";
import {duelRules} from "./rules";
import {matchStandings,totalStats} from "./statistics";
import {resetBoards} from "./match-flow";

function room(count=4) {
  return duelRules.create({matchId:"stats",players:Array.from({length:count},(_,seat)=>({id:`p${seat}`,name:`P${seat}`,seat})),settings:{seed:1},random:()=>0});
}
describe("authoritative match statistics",()=>{
  it("rolls each round into the match exactly once and excludes countdown/spectator time",()=>{
    const s=room();const p=s.players[0];
    p.sent=10;p.received=3;p.cancelled=4;p.game.pieces=20;p.game.lines=8;p.game.elapsed=30;
    s.round=2;resetBoards(s);duelRules.step(s,2,0);
    expect(totalStats(p)).toEqual({sent:10,received:3,cancelled:4,pieces:20,lines:8,seconds:30});
    p.sent=5;p.game.pieces=10;p.game.elapsed=15;
    expect(matchStandings(s)[0]).toMatchObject({stats:{sent:15,pieces:30,seconds:45},apm:20,pps:30/45});
    p.eliminated=true;p.game.status="lost";s.phase="playing";duelRules.step(s,1,0);
    expect(totalStats(p).seconds).toBe(45);
    s.round++;resetBoards(s);expect(totalStats(p).sent).toBe(15);
  });
  it("resets accumulated and current stats on consensus rematch",()=>{
    const s=room(2);s.phase="finished";s.winner="p0";
    const p=s.players[0];p.sent=4;p.game.elapsed=3;p.completedStats.sent=20;p.completedStats.seconds=10;
    for(const actor of s.players) duelRules.apply(s,actor.player.id,{type:"rematch",series:1,round:1},0);
    expect(s.series).toBe(2);expect(totalStats(p)).toEqual({sent:0,received:0,cancelled:0,pieces:0,lines:0,seconds:0});
  });
  it("uses shared ranks for tied wins without letting APM break the tie",()=>{
    const s=room();s.phase="finished";s.winner="p0";
    s.players.forEach((p,i)=>{p.wins=[3,1,1,0][i];p.sent=i*10;p.game.elapsed=10;});
    expect(matchStandings(s).map(row=>row.rank)).toEqual([1,2,2,4]);
    expect(duelRules.getResult(s)?.standings.map(row=>row.rank)).toEqual([1,2,2,4]);
  });
  it("puts the actual forfeit winner first even if a withdrawn player had more wins",()=>{
    const s=room(3);s.phase="finished";s.winner="p2";s.players[0].wins=2;s.players[1].wins=2;
    s.players[0].withdrawn=true;s.players[1].disconnectedAt=0;
    expect(matchStandings(s).map(row=>[row.player.id,row.rank,row.status])).toEqual([["p2",1,"winner"],["p0",2,"withdrawn"],["p1",2,"disconnected"]]);
  });
  it("returns no rate before play, no final ranks on draw, and only public aggregates",()=>{
    const s=room(10);const original=structuredClone(s);
    const rows=duelRules.getPlayerView(s,"p0").standings;
    expect(rows).toHaveLength(10);expect(rows.every(row=>row.apm===null&&row.pps===null)).toBe(true);
    for(const row of rows) {expect(row).not.toHaveProperty("game");expect(row).not.toHaveProperty("pending");}
    expect(s).toEqual(original);
    s.phase="finished";s.winner=null;expect(matchStandings(s).every(row=>row.rank===null)).toBe(true);
  });
});
