import { afterEach, expect, it, vi } from "vitest";
import { prepareLobby } from "./lobby-load";

afterEach(()=>vi.unstubAllGlobals());

it("shares pending downloads, rejects bad hashes and skips metered data saving", async ()=>{
  const cache={match:vi.fn(),put:vi.fn()};
  vi.stubGlobal("window",globalThis);
  vi.stubGlobal("navigator",{connection:{saveData:true}});
  vi.stubGlobal("caches",{open:async()=>cache});
  const hash="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const names=["packs/start-0.part","packs/start-1.part"];
  const files={[names[0]]:[hash,3],[names[1]]:["0".repeat(64),3]};
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  const fetch=vi.fn(async (url:string)=>{
    if(url.endsWith(".json"))return Response.json({launch:names,files});
    await wait;
    return new Response("abc");
  });
  vi.stubGlobal("fetch",fetch);
  const signal=new AbortController().signal;
  await prepareLobby(signal);
  expect(fetch).not.toHaveBeenCalled();
  vi.stubGlobal("navigator",{});
  const jobs=[prepareLobby(signal),prepareLobby(signal)];
  await vi.waitFor(()=>expect(window.narutoWarm?.size).toBe(2));
  release();
  await Promise.all(jobs);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(cache.put).toHaveBeenCalledTimes(1);
  expect(cache.put.mock.calls[0][0]).toContain(hash);
  expect(window.narutoWarm?.size).toBe(0);
  delete window.narutoWarm;
});
