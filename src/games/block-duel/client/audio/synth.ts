import type {Cue} from "../feedback/events";

// Original short arcade tones, synthesized locally: no downloads or samples.
export class BlockAudio {
  private context:AudioContext|null=null;
  private master:GainNode|null=null;
  private voices=new Set<OscillatorNode>();
  private last=new Map<Cue,number>();
  private enabled=true;
  private disposed=false;
  unlock=()=>{
    if(this.disposed||!this.enabled) return;
    try {
      if(!this.context) {
        this.context=new AudioContext();this.master=this.context.createGain();
        this.master.gain.value=.39551;
        // Catch overlapping clear transients while preserving a sharp attack.
        const compressor=this.context.createDynamicsCompressor();
        compressor.threshold.value=-8;compressor.knee.value=10;compressor.ratio.value=8;
        compressor.attack.value=.003;compressor.release.value=.12;
        this.master.connect(compressor);compressor.connect(this.context.destination);
      }
      if(this.context.state==="suspended") void this.context.resume().catch(()=>{});
    } catch { /* Audio unavailable: gameplay continues silently. */ }
  };
  setEnabled(enabled:boolean) {
    this.enabled=enabled;
    if(this.master&&this.context) this.master.gain.setValueAtTime(enabled ? .39551 : 0,this.context.currentTime);
    if(!enabled) this.stop();
  }
  private stop() {for(const voice of this.voices) {try{voice.stop();}catch{}}this.voices.clear();}
  silence() {this.stop();}
  play(kind:Cue,power=1) {
    const ctx=this.context;
    if(!this.enabled||!ctx||ctx.state!=="running"||!this.master||this.disposed) return;
    const time=ctx.currentTime;
    const cooldown=kind==="move" ? .045 : kind==="rotate" ? .045 : .08;
    if(time-(this.last.get(kind)??-Infinity)<cooldown) return;
    this.last.set(kind,time);
    const tone=(hz:number,end:number,duration:number,delay=0,volume=.25,type:OscillatorType="triangle")=>{
      if(this.voices.size>=24) return;
      const at=time+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type=type;osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),at+duration);
      gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(volume,at+.004);gain.gain.exponentialRampToValueAtTime(.001,at+duration);
      osc.connect(gain);gain.connect(this.master!);this.voices.add(osc);
      osc.onended=()=>{this.voices.delete(osc);osc.disconnect();gain.disconnect();};
      osc.start(at);osc.stop(at+duration+.01);
    };
    if(kind==="move") tone(180,120,.035,0,.11,"square");
    else if(kind==="rotate") tone(420,620,.055,0,.16);
    else if(kind==="hold") {tone(330,440,.065);tone(660,660,.08,.05);}
    else if(kind==="lock") {tone(120,42,.11,0,.55);tone(240,80,.045,0,.12,"square");}
    else if(kind==="garbage") {tone(160,95,.16,0,.35,"sawtooth");tone(110,70,.12,.08,.2);}
    else if(kind==="lose") [330,247,165,82].forEach((hz,i)=>tone(hz,hz*.8,.22,i*.09,.28));
    else if(kind==="countdown") tone(power===1 ? 660 : 440,power===1 ? 660 : 440,.09,0,.2,"square");
    else if(["clear","spin","quad","perfect"].includes(kind)) {
      const special=kind!=="clear";
      const strength=kind==="perfect" ? 1.35 : kind==="quad" ? 1.2 : kind==="spin" ? 1.12 : .8+Math.min(4,power)*.065;
      // Three layers: a fast crack, a chesty mid punch audible on phone
      // speakers, then a pitched sub drop. The hit leads the reward notes.
      tone(special ? 1800 : 1250,180,.026,0,.16*strength,"square");
      tone(special ? 260 : 210,85,.105,0,.38*strength,"triangle");
      tone(special ? 115 : 95,38,special ? .27 : .19,0,.8*strength,"sine");
      const notes=kind==="perfect" ? [523,659,784,1047] : kind==="spin" ? [440,659,880] : kind==="quad" ? [392,587,784] : [440,554+Math.min(6,power)*25,740];
      notes.forEach((hz,i)=>tone(hz,hz*.98,special ? .19 : .12,.025+i*.035,special ? .19 : .14));
      if(kind==="perfect") {
        // A second, softer impact under the resolution gives all-clear weight.
        tone(165,55,.22,.12,.42,"sine");tone(1047,1568,.22,.13,.12);
      }
    }
    else {
      const melody=kind==="win" ? [523,659,784,1047] : [440,880];
      melody.forEach((hz,i)=>tone(hz,hz,.14,i*.055,.23));
    }
  }
  dispose() {this.disposed=true;this.stop();if(this.context) void this.context.close().catch(()=>{});this.context=null;this.master=null;}
}
