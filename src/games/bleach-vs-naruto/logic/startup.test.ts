import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

it("loads the engine during boot and prefetches only confirmed, known game files", async () => {
  const source = readFileSync("public/games/bleach-vs-naruto/player/startup.js", "utf8");
  const kinds = ["fighter", "assist", "map"];
  const names = ["packs/boot", "assets/effect.swf", "engine.wasm.part", "packs/images-0.part",
    ...kinds.flatMap(k => ["assets/config/"+k+".xml", k+".swf"])];
  const files = Object.fromEntries(names.map(name => [name, ["stub", 1]]));
  const manifest = {files, launch:["packs/boot"], images:{
    "first.png":["packs/images-0.part",0,1,"image/png"],
    "same.png":["packs/images-0.part",0,1,"image/png"],
  }, wasm:{engine:"engine.wasm.part"}};
  const requests: string[] = [];
  let finish!: () => void;
  const boot = new Promise<void>(resolve => { finish = resolve; });
  const context = {
    fetch: async (url: URL|string) => {
      if (url === "startup.json") return Response.json(manifest);
      const name = new URL(url).pathname.slice(1);
      requests.push(name);
      if (name === "packs/boot") await boot;
      return new Response("x");
    },
    prepareSelection: vi.fn<(packet: unknown[]) => void>(),
    releaseSelection: () => {},
    prepareStartup: async () => {},
  };
  let parsed = 0;
  class Parser {
    parseFromString() {
      const kind = kinds[parsed++];
      return {querySelectorAll:()=>[{
        getAttribute:()=>kind, querySelector:()=>({getAttribute:()=>kind+".swf"}),
      }]};
    }
  }
  runInNewContext(source, {
    window:context, document:{getElementById:()=>({})}, location:{href:"https://test.invalid/"},
    URL, Request, Response, Blob, AbortSignal, performance, crypto:{}, DOMParser:Parser,
    prepareFightMovie: (blob: Blob)=>blob, mode:"host",
  });
  await context.prepareStartup();
  expect(requests).toContain("packs/boot");
  finish();
  await vi.waitFor(()=>expect(parsed).toBe(3));
  context.prepareSelection(["CURSOR",0,"fighter"]);
  context.prepareSelection(["SELECT",1,["../unknown",null,null]]);
  expect(requests.filter(n=>n.endsWith(".swf"))).toEqual(["assets/effect.swf"]);
  const pick = ["fighter",null,null,"assist"];
  context.prepareSelection(["SELECT",1,pick.slice(0,3)]);
  context.prepareSelection(["SELECT",1,["assist"]]);
  await vi.waitFor(()=>expect(requests).toContain("assist.swf"));
  context.prepareSelection(["SELECT",3,...pick,...pick,"map"]);
  await context.fetch("https://test.invalid/map.swf");
  expect(requests.filter(n=>n.endsWith(".swf"))).toEqual([
    "assets/effect.swf","fighter.swf","assist.swf","map.swf",
  ]);
  for (const name of ["first.png","same.png"]) {
    const response=await context.fetch("https://test.invalid/"+name);
    expect(response.headers.get("Content-Length")).toBe("1");
    expect(await response.text()).toBe("x");
  }
  expect(requests.filter(n=>n.startsWith("packs/images"))).toHaveLength(1);
  context.releaseSelection();
  await context.fetch("https://test.invalid/map.swf");
  expect(requests.filter(n=>n==="map.swf")).toHaveLength(2);
});
