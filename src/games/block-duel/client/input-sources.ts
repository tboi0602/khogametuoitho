import type {InputAction} from "./options";
import type {createInputRepeater} from "./input-repeater";

// Keep keyboard and multiple fingers independent: releasing one source must
// not release the same action still held by another source.
export function createInputSources(repeater:ReturnType<typeof createInputRepeater>) {
  const sources=new Map<string,InputAction>();
  const release=(source:string)=>{
    const action=sources.get(source);sources.delete(source);
    if(action && ![...sources.values()].includes(action)) repeater.release(action);
  };
  return {
    press(action:InputAction,source:string,now:number) {
      if(sources.has(source)) return;
      const alreadyHeld=[...sources.values()].includes(action);
      sources.set(source,action);
      if(!alreadyHeld) repeater.press(action,now);
    },
    release,
    clear() {sources.clear();repeater.clear();},
  };
}
export type TouchInput={press:(action:InputAction,source:string)=>void;release:(source:string)=>void};
