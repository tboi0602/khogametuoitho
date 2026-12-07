import {afterEach,describe,it,expect,vi} from "vitest";
import {BlockAudio} from "./synth";

function fakeAudio() {
  const param=()=>({value:0,setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()});
  const voices:Array<{stop:ReturnType<typeof vi.fn>}>=[];
  const ctx={state:"running",currentTime:0,destination:{},resume:vi.fn(async()=>{}),close:vi.fn(async()=>{}),
    createDynamicsCompressor:vi.fn(()=>({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),connect:vi.fn()})),
    createGain:vi.fn(()=>({gain:param(),connect:vi.fn(),disconnect:vi.fn()})),
    createOscillator:vi.fn(()=>{const voice={frequency:param(),type:"triangle",connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null};voices.push(voice);return voice;})};
  const constructor=vi.fn(function(){return ctx;});vi.stubGlobal("AudioContext",constructor);
  return {ctx,voices,constructor};
}
afterEach(()=>vi.unstubAllGlobals());
describe("bounded gesture-unlocked audio",()=>{
  it("does not autoplay; mute stops current and future tones and dispose closes resources",()=>{
    const {ctx,voices,constructor}=fakeAudio();const sound=new BlockAudio();
    sound.play("win");expect(constructor).not.toHaveBeenCalled();
    sound.unlock();sound.play("lock");expect(voices).toHaveLength(2);
    sound.setEnabled(false);expect(voices.every(v=>v.stop.mock.calls.length>=2)).toBe(true);
    sound.play("win");expect(voices).toHaveLength(2);
    sound.dispose();expect(ctx.close).toHaveBeenCalledOnce();sound.unlock();expect(constructor).toHaveBeenCalledOnce();
  });
  it("rate limits repeated movement and bounds voices during rapid multi-event bursts",()=>{
    const {ctx,voices}=fakeAudio();const sound=new BlockAudio();sound.unlock();
    for(let i=0;i<100;i++) sound.play("move");expect(voices).toHaveLength(1);
    for(let i=0;i<100;i++) {ctx.currentTime+=.1;sound.play("perfect");}
    expect(voices.length).toBeLessThanOrEqual(24);sound.dispose();
  });
  it("tolerates unavailable browser audio",()=>{
    vi.stubGlobal("AudioContext",class {constructor(){throw new Error("Unavailable");}});
    const sound=new BlockAudio();expect(()=>{sound.unlock();sound.play("lock");sound.dispose();}).not.toThrow();
  });
});
