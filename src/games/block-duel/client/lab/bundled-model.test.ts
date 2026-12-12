import {afterEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {BUNDLED_NEURAL_ID,loadBundledModels} from "./bundled-model";
const neural=JSON.parse(readFileSync("public/games/block-duel/ai/neural-v30.json","utf8"));
const linear=JSON.parse(readFileSync("public/games/block-duel/ai/linear-v30.json","utf8"));
afterEach(()=>vi.unstubAllGlobals());
describe("bundled standalone V30",()=>{
 it("ships the exact frozen artifact and loads its paired baseline",async()=>{
  expect(createHash("sha256").update(readFileSync("public/games/block-duel/ai/neural-v30.json")).digest("hex")).toBe("3cc7972d1bac8091a977d2f95ca744b99f5c7f1c08069dd0b508222742c0e246");
  const fetcher=vi.fn(async(url:string)=>({ok:true,json:async()=>url.includes("linear-") ? linear : neural}));vi.stubGlobal("fetch",fetcher);
  const pair=await loadBundledModels();expect(pair[1].id).toBe(BUNDLED_NEURAL_ID);expect(pair[1].baselineId).toBe(pair[0].id);expect(pair[1].model).toEqual(neural.model);expect(fetcher).toHaveBeenCalledTimes(2);
 });
 it("rejects a partial download",async()=>{vi.stubGlobal("fetch",vi.fn(async()=>({ok:false})));await expect(loadBundledModels()).rejects.toThrow("Không tải được");});
 it("rejects a mismatched pair",async()=>{vi.stubGlobal("fetch",vi.fn(async(url:string)=>({ok:true,json:async()=>url.includes("linear-") ? {...linear,id:"wrong"} : neural})));await expect(loadBundledModels()).rejects.toThrow("không khớp");});
});
