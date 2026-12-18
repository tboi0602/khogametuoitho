import { expect, it, vi } from "vitest";
import { createRematchRequest } from "./rematch-request";

it("starts one match for concurrent clicks, then allows the next rematch", async () => {
  const request = createRematchRequest();
  let resolve!: (value: boolean) => void;
  const start = vi.fn(() => new Promise<boolean>(done => { resolve = done; }));
  const first = request.run(start);
  const second = request.run(start);
  expect(second).toBe(first);
  await Promise.resolve();
  expect(start).toHaveBeenCalledOnce();
  resolve(true);
  expect(await first).toBe(true);
  const next = vi.fn(async () => true);
  await request.run(next);
  expect(next).toHaveBeenCalledOnce();
});

it("releases the guard after a failed launch so the same room can retry", async () => {
  const request = createRematchRequest();
  await expect(request.run(async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  expect(await request.run(async () => false)).toBe(false);
  expect(await request.run(async () => true)).toBe(true);
});
