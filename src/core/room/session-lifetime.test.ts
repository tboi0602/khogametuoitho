import { afterEach, expect, it, vi } from "vitest";
import { sessionLifetime } from "./session-lifetime";

afterEach(() => vi.useRealTimers());
it("keeps the connection during effect replay and closes on real unmount", () => {
  vi.useFakeTimers();
  const session = sessionLifetime();
  const close = vi.fn();
  session.retain();
  session.release(close);
  session.retain();
  vi.runAllTimers();
  expect(close).not.toHaveBeenCalled();
  session.release(close);
  vi.runAllTimers();
  expect(close).toHaveBeenCalledOnce();
});
