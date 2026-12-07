import {describe,it,expect} from "vitest";
import {duelRules} from "./rules";
import {distributeAttack,TARGETING_GRACE} from "./targeting";
import {pendingRows,MAX_PENDING} from "./garbage";

function room(count=10) {
  return duelRules.create({matchId:"fair",players:Array.from({length:count},(_,seat)=>({id:`p${seat}`,name:`P${seat}`,seat})),settings:{seed:23},random:()=>0});
}
describe("automatic anti-pile-on routing",()=>{
  it("spreads a large attack into four-row packets across all nine opponents without multiplying damage",()=>{
    const s=room();distributeAttack(s,s.players[0],36);
    expect(s.players.slice(1).map(p=>pendingRows(p.pending))).toEqual(Array(9).fill(4));
    expect(s.players[0].sent).toBe(36);expect(s.players[0].pending).toEqual([]);
  });
  it("shares grace across attackers even when the recipient cancels the queued garbage",()=>{
    const s=room();distributeAttack(s,s.players[0],4);
    const first=s.players.find(p=>p.pending.length)!;first.pending=[];
    const attacker=s.players.find(p=>p!==first&&p!==s.players[0])!;
    distributeAttack(s,attacker,4);expect(first.pending).toEqual([]);
    expect(s.players.filter(p=>p.pending.length)).toHaveLength(1);
  });
  it("skips disconnected, eliminated, withdrawn and full queues",()=>{
    const s=room(6);s.players[1].disconnectedAt=0;s.players[2].eliminated=true;s.players[3].withdrawn=true;
    s.players[4].pending=[{rows:MAX_PENDING,hole:0,readyAt:1}];
    distributeAttack(s,s.players[0],9);expect(pendingRows(s.players[5].pending)).toBe(9);
    expect(s.players[0].sent).toBe(9);
  });
  it("keeps 1v1 attacks flowing through grace and caps, with no recipients dropping damage safely",()=>{
    const s=room(2);distributeAttack(s,s.players[0],50);
    expect(pendingRows(s.players[1].pending)).toBe(MAX_PENDING);expect(s.players[0].sent).toBe(MAX_PENDING);
    s.players[1].eliminated=true;distributeAttack(s,s.players[0],4);expect(s.players[0].sent).toBe(MAX_PENDING);
  });
  it("uses seed-stable ties and lets recent damage pressure decay over time",()=>{
    const a=room(),b=room();
    for(let i=0;i<20;i++) {
      distributeAttack(a,a.players[i%10],4);distributeAttack(b,b.players[i%10],4);
    }
    expect(a.players.map(p=>p.pending)).toEqual(b.players.map(p=>p.pending));
    const s=room(3);s.players[1].targetingLoad=100;s.players[1].targetedAt=0;
    s.players[2].targetingLoad=1;s.players[2].targetedAt=100;
    s.clock=100+TARGETING_GRACE;distributeAttack(s,s.players[0],4);
    expect(pendingRows(s.players[1].pending)).toBe(4);
  });
  it("resets pressure at the next round",()=>{
    const s=room(3);s.phase="playing";distributeAttack(s,s.players[0],8);
    s.players[1].game.status="lost";s.players[2].game.status="lost";duelRules.step(s,1/60,0);duelRules.step(s,2,0);
    expect(s.players.every(p=>p.targetingLoad===0&&p.targetId===null)).toBe(true);
  });
});
