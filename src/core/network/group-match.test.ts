import { expect, it } from "vitest";
import { ABANDONED_MS, GroupBudget } from "../../../cloudflare/group-budget";
import { GroupMatch } from "../../../cloudflare/group-match";
import { parseRoster } from "../../../cloudflare/pair-match";
import type { View as DrawingView } from "../../games/ve-doan-tu/logic/types";

it("accepts drawing delivery feedback after the final turn without changing the result", () => {
  const match = new GroupMatch("ve-doan-tu", players.slice(0, 2), "final", { rounds: 1, choices: "1" });
  for (let i = 0; i < 1000 && !match.finished; i++) match.step(1000);
  expect(match.finished).toBe(true);
  const view = match.view(0) as DrawingView;
  expect(match.apply(0, { type: "ack", turn: view.turn, ops: view.ops.total, log: view.log.total, scoresRev: view.scoresRev }, match.round)).toBe(false);
  expect(match.view(0)).toMatchObject({ phase: "final", ops: { items: [] }, log: { items: [] } });
  expect((match.view(0) as DrawingView).players).toBeUndefined();
  expect(match.apply(0, { type: "resync", turn: view.turn, ops: 0, log: 0 }, match.round)).toBe(true);
  expect((match.view(0) as DrawingView).players).toBeDefined();
  expect(match.apply(0, { type: "op", ops: [["c"]] }, match.round)).toBe(false);
});

const players=["a","b","c","d"].map((id,seat)=>({id,name:id,seat}));
it("limits large rosters to the preview and retains validated selections",()=>{
  const seats=players.map(p=>({...p,character:"red"}));
  expect(parseRoster(seats)).toBeNull();
  expect(parseRoster(seats,4)).toEqual(seats);
  expect(parseRoster([...seats,seats[0]],4)).toBeNull();
});

it("marks a silent seat missing without removing it and clears only an abandoned room",()=>{
  const b=new GroupBudget(4);
  for(let side=0;side<4;side++)b.signal(side,100);
  b.signal(1,100+ABANDONED_MS/2);
  expect(b.paused).toBe(false);
  expect(b.seats[0].missing).toBe(true);
  expect(b.result).toBeUndefined();
  b.signal(0,200+ABANDONED_MS);
  expect(b.seats[0].missing).toBe(false);
  b.check(300+ABANDONED_MS*3);
  expect(b.result).toBe("cancel");
});

it("passes over a missing card player's turn and hides other hands",()=>{
  const m=new GroupMatch("tien-len",players,"test",{white:"off"});
  const views=players.map((_,i)=>m.view(i));
  const dealer=views.findIndex(v=>"match" in v && v.you===v.match.turn);
  const view=views[dealer];
  if(!("match" in view))throw Error("missing hand");
  expect(view.match.hand).toHaveLength(13);
  expect(view.match.players.every(p=>!("hand" in p))).toBe(true);
  m.connection(dealer,true);
  m.step(250);
  expect(m.view(dealer)).toMatchObject({match:{revision:0,remainingMs:5000}});
  m.step(5000);
  expect(m.view(dealer)).toMatchObject({match:{revision:1}});
  m.forfeit(dealer);
  expect(m.view(dealer)).toMatchObject({match:{turn:expect.not.stringMatching("^"+view.you+"$")}});
  m.step(22000);
  expect(m.view(dealer)).toMatchObject({match:{revision:3}});
});

it("runs mist-herd, ve-doan-tu and tron-trong-tranh on GroupMatch server-side", () => {
  const mist = new GroupMatch("mist-herd", players, "mh1", {});
  mist.step(100);
  const mistViews = players.map((_, i) => mist.view(i) as { actors: unknown[]; tick: number; hunter: boolean });
  const hunterView = mistViews.find((v) => v.hunter)!;
  const deerView = mistViews.find((v) => !v.hunter)!;
  expect(hunterView.actors.length).toBe(1); // hiding phase: hunter cannot see deer
  expect(deerView.actors.length).toBeGreaterThan(10);
  expect(deerView.tick).toBeGreaterThan(0);

  const draw = new GroupMatch("ve-doan-tu", players, "vd1", { rounds: 1, choices: "1" });
  const dv0 = draw.view(0) as { phase: string; word: string | null; drawerId: string };
  const dv1 = draw.view(1) as { phase: string; word: string | null; drawerId: string };
  expect(dv0.phase).toBe("drawing");
  expect(dv0.word).not.toBeNull();
  expect(dv1.word).toBeNull();
  expect(draw.apply(1, { type: "guess", text: dv0.word }, draw.round)).toBe(true);
  const dv1After = draw.view(1) as { players?: Array<{ id: string; score: number }> };
  expect(dv1After.players?.find((p) => p.id === players[1].id)?.score).toBeGreaterThan(100);

  const paint = new GroupMatch("tron-trong-tranh", players, "tt1", {});
  paint.step(100);
  const pv0 = paint.view(0) as { phase: string; lobby: unknown[] };
  expect(pv0.phase).toBe("lobby");
  expect(pv0.lobby).toHaveLength(4);

  // Supports up to 10 players in mist-herd and ve-doan-tu
  const tenPlayers = Array.from({ length: 10 }, (_, seat) => ({ id: "u" + seat, name: "U" + seat, seat }));
  expect(parseRoster(tenPlayers, 10)).toHaveLength(10);
  const mist10 = new GroupMatch("mist-herd", tenPlayers, "mh10", {});
  mist10.step(50);
  const deer10 = tenPlayers
    .map((_, i) => mist10.view(i) as { actors: unknown[]; hunter: boolean })
    .find((v) => !v.hunter)!;
  expect(deer10.actors.length).toBeGreaterThan(10);
  const draw10 = new GroupMatch("ve-doan-tu", tenPlayers, "vd10", { rounds: 1, choices: "1" });
  expect((draw10.view(0) as { players?: unknown[] }).players).toHaveLength(10);
});

it("carries mist-herd room scores across GroupMatch rematches", () => {
  const pair = players.slice(0, 2);
  const m1 = new GroupMatch("mist-herd", pair, "mh-s1", {
    timers: { hide: 1, day: 10, night: 5 },
  });
  for (let i = 0; i < 100 && !m1.finished; i++) m1.step(250);
  expect(m1.finished).toBe(true);
  const v1 = m1.view(0) as {
    summary: { round: number; players: Array<{ id: string; totalPoints: number }> } | null;
  };
  expect(v1.summary?.round).toBe(1);
  const m2 = m1.next("mh-s2", { timers: { hide: 1, day: 10, night: 5 } });
  for (let i = 0; i < 100 && !m2.finished; i++) m2.step(250);
  expect(m2.finished).toBe(true);
  const v2 = m2.view(0) as {
    summary: { round: number; players: Array<{ id: string; totalPoints: number }> } | null;
  };
  expect(v2.summary?.round).toBe(2);
  const totalSum = v2.summary!.players.reduce((sum, p) => sum + p.totalPoints, 0);
  expect(totalSum).toBeGreaterThanOrEqual(6);
});
