import { afterEach, expect, it, vi } from "vitest";
import { createViewSync } from "./view-sync";
import { GroupMatch } from "../../../../cloudflare/group-match";
import type { View } from "../logic/types";

afterEach(() => vi.useRealTimers());

it("drops old ink, chat and scheduled ACKs when the next match reuses turn 1", () => {
  vi.useFakeTimers();
  const match = new GroupMatch("ve-doan-tu", [0, 1].map(seat => ({ id: `${seat}`, name: `${seat}`, seat })), "old", { choices: "1" });
  const dispatch = vi.fn();
  const sync = createViewSync(dispatch);
  match.apply(0,{type:"op",ops:[["p",1,1]]},1);
  const old=match.view(0) as View;
  sync.receive(old);
  const next={...old,matchId:"new",ops:{base:0,total:0,items:[]},log:{base:0,total:0,items:[]}};
  expect(sync.receive(next)).toEqual({ops:[],log:[]});
  vi.advanceTimersByTime(100);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type:"ack",ops:0,log:0}));
  sync.dispose();
});

it("merges ink immediately, coalesces ACKs and retries a skipped ACK without flooding", () => {
  vi.useFakeTimers();
  const match = new GroupMatch("ve-doan-tu", [0, 1].map(seat => ({ id: `${seat}`, name: `${seat}`, seat })), "m", { choices: "1" });
  const dispatch = vi.fn();
  const sync = createViewSync(dispatch);
  for (let i = 0; i < 20; i++) {
    match.apply(0, { type: "op", ops: [["p", 1, 1]] }, match.round);
    expect(sync.receive(match.view(1) as View).ops).toHaveLength(i + 1);
  }
  expect(dispatch).not.toHaveBeenCalled();
  vi.advanceTimersByTime(100);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "ack", ops: 20 }));
  for (let i = 0; i < 100; i++) sync.receive(match.view(1) as View);
  vi.advanceTimersByTime(900);
  expect(dispatch).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(100);
  sync.receive(match.view(1) as View);
  vi.advanceTimersByTime(100);
  expect(dispatch).toHaveBeenCalledTimes(2);
  sync.dispose();
});

it("requests missing data, replaces old-turn feedback and cancels pending work on exit", () => {
  vi.useFakeTimers();
  const match = new GroupMatch("ve-doan-tu", [0, 1].map(seat => ({ id: `${seat}`, name: `${seat}`, seat })), "m", { choices: "1" });
  const view = match.view(0) as View;
  const dispatch = vi.fn();
  const sync = createViewSync(dispatch);
  sync.receive({ ...view, ops: { base: 3, total: 4, items: [["p", 1, 1]] } });
  vi.advanceTimersByTime(100);
  expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "resync", ops: 0 }));
  sync.receive({ ...view, ops: { base: 0, total: 1, items: [["p", 1, 1]] } });
  expect(sync.receive({ ...view, turn: view.turn + 1 }).ops).toEqual([]);
  vi.advanceTimersByTime(100);
  expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "ack", turn: view.turn + 1, ops: 0 }));
  sync.receive({ ...view, turn: view.turn + 2 });
  sync.dispose();
  vi.advanceTimersByTime(1000);
  expect(dispatch).toHaveBeenCalledTimes(2);
});
