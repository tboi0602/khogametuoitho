import { afterEach, describe, expect, it, vi } from "vitest";
import { getRoomRtt, monitorPing } from "./ping";
import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "./transport";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
function setup(host = false) {
  vi.useFakeTimers();
  let now = 100;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  let receive: (message: unknown) => void = () => {};
  let status: (value: "connected" | "closed") => void = () => {};
  const quality = vi.fn(), off = vi.fn(), offStatus = vi.fn(), update = vi.fn();
  const transport: Transport = { status: "connected", send: vi.fn(), sendTo: vi.fn(), close: vi.fn(), subscribe: fn => { receive = fn; return off; }, subscribeStatus: fn => { status = fn; return offStatus; } };
  const dispose = monitorPing(transport, "room", "match", host, ["guest"], update, quality);
  const reply = (extra = {}) => receive({ type: "PONG", protocol: PROTOCOL_VERSION, sessionId: "room", matchId: "match", payload: { sentAt: 100 }, ...(host ? { senderId: "guest" } : {}), ...extra });
  return { quality, transport, update, dispose, off, offStatus, reply, receive: (message: unknown) => receive(message), status, time: (value: number) => { now = value; } };
}
describe("network ping", () => {
  it("measures variation per peer and resets after a stale sample", () => {
    const s = setup();
    s.time(180); s.reply();
    expect(s.quality).toHaveBeenLastCalledWith("host", null);
    s.time(2100); vi.advanceTimersByTime(2000);
    s.time(2200); s.reply({ payload: { sentAt: 2100 } });
    expect(s.quality).toHaveBeenLastCalledWith("host", 20);
    s.time(4100); vi.advanceTimersByTime(2000);
    s.time(4200); s.reply({ payload: { sentAt: 4100 } });
    expect(s.quality).toHaveBeenLastCalledWith("host", 15);
    s.time(11000); vi.advanceTimersByTime(2000);
    s.time(11080); s.reply({ payload: { sentAt: 11000 } });
    expect(s.quality).toHaveBeenLastCalledWith("host", null);
    s.dispose();
  });
  it("measures actual RTT, rejects other matches and expires stale samples", () => {
    const s = setup();
    s.time(175);
    s.reply({ matchId: "other" });
    expect(s.update).not.toHaveBeenCalledWith(75);
    s.reply();
    expect(s.update).toHaveBeenLastCalledWith(75);
    expect(getRoomRtt(s.transport)).toBe(75);
    s.time(9000); vi.advanceTimersByTime(2000);
    expect(s.update).toHaveBeenLastCalledWith(null);
    s.dispose();
    expect(getRoomRtt(s.transport)).toBeUndefined();
    expect(s.off).toHaveBeenCalledOnce(); expect(s.offStatus).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("routes host probes and replies to the authenticated player only", () => {
    const s = setup(true);
    expect(s.transport.sendTo).toHaveBeenCalledWith("guest", expect.objectContaining({ type: "PING" }));
    s.time(140); s.reply({ senderId: "stranger" });
    expect(s.update).not.toHaveBeenCalledWith(40);
    s.reply(); expect(s.update).toHaveBeenLastCalledWith(40);
    s.receive({ type: "PING", protocol: PROTOCOL_VERSION, sessionId: "room", matchId: "match", senderId: "guest", payload: { sentAt: 321 } });
    expect(s.transport.sendTo).toHaveBeenLastCalledWith("guest", expect.objectContaining({ type: "PONG", payload: { sentAt: 321 } }));
    s.status("closed"); expect(s.update).toHaveBeenLastCalledWith(null);
    s.dispose();
  });
  it("accepts a delayed outstanding probe but never replays the same response", () => {
    const s = setup();
    s.time(2100); vi.advanceTimersByTime(2000);
    s.time(2600); s.reply();
    expect(s.update).toHaveBeenLastCalledWith(2500);
    const calls = s.update.mock.calls.length;
    s.reply(); expect(s.update).toHaveBeenCalledTimes(calls);
    s.dispose();
  });
});
