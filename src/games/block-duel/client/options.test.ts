import {describe,it,expect} from "vitest";
import {DEFAULT_OPTIONS,parseOptions} from "./options";
describe("stored solo controls",()=>{
  it("restores valid settings",()=>expect(parseOptions(JSON.parse(JSON.stringify(DEFAULT_OPTIONS)))).toEqual(DEFAULT_OPTIONS));
  it("rejects damaged, duplicate and reserved bindings",()=>{
    for(const raw of [null,{}, {...DEFAULT_OPTIONS,arr:-1},{...DEFAULT_OPTIONS,das:Infinity},{...DEFAULT_OPTIONS,sdf:0},{...DEFAULT_OPTIONS,drill:"missing"},{...DEFAULT_OPTIONS,keys:{...DEFAULT_OPTIONS.keys,hold:"Space"}},{...DEFAULT_OPTIONS,keys:{...DEFAULT_OPTIONS.keys,hold:"Escape"}}]) expect(parseOptions(raw)).toBeNull();
  });
  it("accepts ARR 0 and migrates existing saved preferences without key conflicts",()=>{
    expect(parseOptions({...DEFAULT_OPTIONS,arr:0})?.arr).toBe(0);
    const legacy={mode:"sprint",das:140,arr:20,keys:{left:"ArrowLeft",right:"ArrowRight",down:"ArrowDown",drop:"Space",cw:"KeyA",ccw:"KeyZ",hold:"KeyC"}};
    const result=parseOptions(legacy);
    expect(result?.keys.cw).toBe("KeyA");expect(result?.keys.rotate180).toBe("ShiftLeft");
    expect(result?.sdf).toBe("infinity");expect(result?.drill).toBe("none");
  });
});
