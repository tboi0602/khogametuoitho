import { afterEach, describe, expect, it, vi } from "vitest";
import { createResumableTransport, RESUME_WINDOW_MS } from "./resumable-transport";
import type { Transport, TransportStatus } from "./transport";

function channel(initial: TransportStatus = "connecting") {
  const messages = new Set<(message: unknown) => void>();
  const statuses = new Set<(status: TransportStatus) => void>();
  const sent: unknown[] = [];
  return {
    sent,
    status: initial,
    send(message: unknown) { sent.push(message); },
    subscribe(listener: (message: unknown) => void) { messages.add(listener); return () => { messages.delete(listener); }; },
    subscribeStatus(listener: (status: TransportStatus) => void) { statuses.add(listener); listener(this.status); return () => { statuses.delete(listener); }; },
    close: vi.fn(),
    emit(message: unknown) { messages.forEach((listener) => listener(message)); },
    set(status: TransportStatus) { this.status = status; statuses.forEach((listener) => listener(status)); },
  };
}
const hello = () => ({ type: "HELLO" });
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

function setup() {
  vi.useFakeTimers();
  const first = channel();
  const dialed: Array<ReturnType<typeof channel>> = [];
  const dial = vi.fn(async (): Promise<Transport> => { const next = channel(); dialed.push(next); return next; });
  const transport = createResumableTransport(first, { dial, hello });
  const seen: string[] = [];
  transport.subscribeStatus((status) => seen.push(status));
  transport.subscribeLink!((up) => seen.push(up ? "up" : "down"));
  return { first, dialed, dial, transport, seen };
}
const tick = async (ms: number) => { vi.advanceTimersByTime(ms); await settle(); };

afterEach(() => vi.useRealTimers());

describe("resumable guest channel", () => {
  it("behaves like the inner channel until the host says welcome", () => {
    const { first, dial, seen } = setup();
    first.set("error");
    expect(seen).toEqual(["connecting", "error"]);
    expect(dial).not.toHaveBeenCalled();
  });
  it("redials after a drop, reclaims the seat and keeps subscribers", async () => {
    const { first, dialed, transport, seen } = setup();
    const received: unknown[] = [];
    transport.subscribe((message) => received.push(message));
    first.set("connected");
    first.emit({ type: "WELCOME" });
    first.set("closed");
    expect(transport.status).toBe("connected");
    transport.send({ type: "GAME_ACTION" });
    expect(first.sent).toEqual([]);
    await tick(0);
    dialed[0].set("connected");
    expect(dialed[0].sent).toEqual([{ type: "HELLO" }]);
    dialed[0].emit({ type: "WELCOME" });
    expect(seen.slice(-2)).toEqual(["down", "up"]);
    transport.send({ type: "GAME_ACTION" });
    expect(dialed[0].sent).toHaveLength(2);
    expect(received).toHaveLength(2);
  });
  it("retries an attempt that never answers", async () => {
    const { first, dial } = setup();
    first.emit({ type: "WELCOME" });
    first.set("closed");
    await tick(0);
    await tick(12_000);
    await tick(1000);
    expect(dial).toHaveBeenCalledTimes(2);
  });
  it("reports the room lost after the resume window", async () => {
    const { first, dial, transport, seen } = setup();
    dial.mockImplementation(async () => { throw new Error("offline"); });
    first.emit({ type: "WELCOME" });
    first.set("closed");
    for (let i = 0; i < RESUME_WINDOW_MS / 1000 + 10; i++) await tick(1000);
    expect(seen.at(-1)).toBe("error");
    expect(transport.errorMessage).toContain("Mất kết nối");
    const calls = dial.mock.calls.length;
    await tick(30_000);
    expect(dial).toHaveBeenCalledTimes(calls);
  });
  it("stops redialing once closed", async () => {
    const { first, dial, transport } = setup();
    first.emit({ type: "WELCOME" });
    first.set("closed");
    transport.close();
    await tick(60_000);
    expect(dial).not.toHaveBeenCalled();
  });
});
