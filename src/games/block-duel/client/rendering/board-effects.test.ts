import {afterEach,describe,it,expect,vi} from "vitest";
import {createBoardEffects} from "./board-effects";

afterEach(()=>vi.unstubAllGlobals());
describe("bounded board feedback",()=>{
  it("keeps color feedback but removes particle movement in reduced-motion mode, and cancels on dispose",()=>{
    let frame:FrameRequestCallback=()=>{};
    vi.stubGlobal("window",{devicePixelRatio:1});
    vi.stubGlobal("requestAnimationFrame",vi.fn((fn:FrameRequestCallback)=>{frame=fn;return 1;}));
    const cancel=vi.fn();vi.stubGlobal("cancelAnimationFrame",cancel);
    const ctx={setTransform:vi.fn(),clearRect:vi.fn(),strokeRect:vi.fn(),fillRect:vi.fn()};
    const canvas={width:300,height:600,getContext:()=>ctx} as unknown as HTMLCanvasElement;
    let reduced=true;const effects=createBoardEffects(canvas,()=>reduced);
    effects.emit({kind:"spin",power:2,points:[[100,500]]});frame(performance.now()+30);
    expect(ctx.strokeRect).toHaveBeenCalled();expect(ctx.fillRect).not.toHaveBeenCalled();
    reduced=false;frame(performance.now()+40);expect(ctx.fillRect).toHaveBeenCalled();
    effects.dispose();expect(cancel).toHaveBeenCalled();
    const count=ctx.fillRect.mock.calls.length;effects.emit({kind:"spin",power:2,points:[[100,500]]});frame(performance.now()+50);
    expect(ctx.fillRect).toHaveBeenCalledTimes(count);
  });
});
