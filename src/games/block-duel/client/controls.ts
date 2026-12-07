import type { Action } from "../logic/engine";
import type { InputAction, Options } from "./options";
import { createInputRepeater } from "./input-repeater";
import { createInputSources } from "./input-sources";
export function bindControls(options: Options, dispatch:(action:Action)=>void, playing:()=>boolean, softInterval:()=>number) {
  const repeater = createInputRepeater(options,dispatch,playing,softInterval);
  const sources=createInputSources(repeater);
  const clear = () => sources.clear();
  const keydown = (e:KeyboardEvent) => {
    if(e.target instanceof Element && e.target.closest("input,select,textarea,button,summary,a,[data-native-keys]")) return;
    if(e.code === "Escape" || e.code === "Enter") {e.preventDefault();if(!e.repeat) {clear();dispatch(e.code==="Escape" && playing() ? "pause" : "start");}return;}
    const action = (Object.keys(options.keys) as InputAction[]).find(action=>options.keys[action]===e.code);
    if(!action) return;
    e.preventDefault();
    if(e.repeat || !playing()) return;
    sources.press(action,`key:${e.code}`,performance.now());
  };
  const keyup = (e:KeyboardEvent) => sources.release(`key:${e.code}`);
  const blur = () => {clear();dispatch("pause");};
  const visibility = () => {if(document.hidden) blur();};
  window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);window.addEventListener("blur",blur);document.addEventListener("visibilitychange",visibility);
  return {
    clear,
    press:(action:InputAction,source:string)=>{if(playing()) sources.press(action,source,performance.now());},
    release:sources.release,
    update:(now:number)=>{if(!playing()) clear();else repeater.update(now);},
    dispose() {clear();window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);window.removeEventListener("blur",blur);document.removeEventListener("visibilitychange",visibility);},
  };
}
