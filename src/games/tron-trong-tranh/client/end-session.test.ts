import { expect, it, vi } from "vitest";
import { createEndSession } from "./end-session";
import { rules } from "../logic/rules";
import { settings } from "../logic/settings";

function setup() {
  const players = [0, 1].map(seat => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const state = rules.create({ players, matchId: "m", settings: { ...settings(null), round: 0 }, random: () => 0 });
  state.phase = "end";
  const options = { players: () => players, openLounge: vi.fn(), nextRound: vi.fn(async () => true), onError: vi.fn() };
  return { state, options, session: createEndSession(options), view: () => rules.getPlayerView(state, "p0") };
}

it("waits for both votes and starts only once even with repeated result snapshots", () => {
  const { state, options, session, view } = setup();
  rules.apply(state, "p0", { type: "again" }, 0);
  session.update(view());
  expect(options.nextRound).not.toHaveBeenCalled();
  rules.apply(state, "p1", { type: "again" }, 0);
  for (let i = 0; i < 10; i++) session.update(view());
  expect(options.nextRound).toHaveBeenCalledOnce();
  expect(options.openLounge).not.toHaveBeenCalled();
});
it("allows another unanimous rematch after the server replaces match state",()=>{
  const {state,options,session,view}=setup();
  state.again=new Set(["p0","p1"]);session.update(view());
  state.matchId="next";state.phase="lobby";state.again.clear();session.update(view());
  state.phase="end";state.again=new Set(["p0","p1"]);session.update(view());
  expect(options.nextRound).toHaveBeenCalledTimes(2);
});

it("returns the shared room to the lounge on a guest request instead of starting another match", () => {
  const { state, options, session, view } = setup();
  rules.apply(state, "p0", { type: "again" }, 0);
  rules.apply(state, "p1", { type: "again" }, 0);
  expect(rules.apply(state, "outsider", { type: "lounge" }, 0)).toBe(false);
  expect(rules.apply(state, "p1", { type: "lounge" }, 0)).toBe(true);
  for (let i = 0; i < 10; i++) session.update(view());
  expect(options.openLounge).toHaveBeenCalledOnce();
  expect(options.nextRound).not.toHaveBeenCalled();
});

it("handles a failed restart and ignores late errors after leaving the match", async () => {
  const { state, options, session, view } = setup();
  options.nextRound.mockRejectedValueOnce(new Error("offline"));
  state.again = new Set(["p0", "p1"]);
  session.update(view());
  await vi.waitFor(() => expect(options.onError).toHaveBeenCalledOnce());
  const next = setup();
  next.options.nextRound.mockRejectedValueOnce(new Error("offline"));
  next.state.again = new Set(["p0", "p1"]);
  next.session.update(next.view());
  next.session.dispose();
  await Promise.resolve();
  await Promise.resolve();
  expect(next.options.onError).not.toHaveBeenCalled();
});
