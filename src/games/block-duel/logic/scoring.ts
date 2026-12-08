import type { ClearEvent, Spin, State } from "./types";

export function scoreClear(s: State, lines: number, spin: Spin | null, perfect: boolean): ClearEvent {
  const difficult=lines>0 && (lines===4 || spin!==null);
  const bonus=difficult && s.backToBack>0;
  s.combo=lines>0 ? s.combo+1 : -1;
  if(difficult) s.backToBack++;
  else if(lines>0) s.backToBack=0;
  const base=spin ? (spin.mini ? [100,200,400,800,1600] : [400,800,1200,1600,2600])[lines] : [0,100,300,500,800][lines];
  const points=Math.floor(base*(bonus ? 1.5 : 1))+Math.max(0,s.combo)*50+(perfect ? 3500 : 0);
  return {id:s.pieces,at:s.elapsed,lines,spin,combo:s.combo,backToBack:s.backToBack,bonus,perfect,points};
}

export function clearLabel(event: ClearEvent) {
  const lines=["","Single","Double","Triple","Quad"][event.lines];
  return [event.spin ? `${event.spin.mini ? "Mini " : ""}${event.spin.kind}-Spin` : "",lines].filter(Boolean).join(" ") || "Đặt khối";
}
