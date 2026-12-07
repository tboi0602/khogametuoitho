import type {FeedbackEvent} from "../feedback/events";

type Burst={event:FeedbackEvent;at:number};
export function createBoardEffects(canvas:HTMLCanvasElement,reduced:()=>boolean) {
  const ctx=canvas.getContext("2d");
  let bursts:Burst[]=[],raf=0,disposed=false;
  const render=(now:number)=>{
    raf=0;if(!ctx||disposed) return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==300*dpr) {canvas.width=300*dpr;canvas.height=600*dpr;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,300,600);
    bursts=bursts.filter(burst=>now-burst.at<420);
    for(const {event,at} of bursts) {
      const t=(now-at)/420,alpha=(1-t)*(1-t);
      const color=event.kind==="garbage"||event.kind==="lose" ? "#ff7a87" : event.kind==="spin" ? "#c599f5" : event.kind==="perfect"||event.kind==="win" ? "#ffcf4b" : "#5fdbeb";
      ctx.globalAlpha=alpha*.65;ctx.strokeStyle=color;ctx.lineWidth=event.kind==="lock" ? 2 : 4;
      ctx.strokeRect(2,2,296,596);
      if(!reduced()) {
        for(const [index,[x,y]] of event.points.entries()) {
          if(event.kind==="lock") {
            ctx.globalAlpha=alpha*.35;ctx.fillStyle=color;
            ctx.fillRect(x-12,Math.max(0,y-110),24,Math.min(110,y));
            ctx.globalAlpha=alpha;ctx.fillRect(x-14,y+11,28,3);
          } else {
            const count=Math.min(10,4+event.power);
            for(let n=0;n<count;n++) {
              const angle=(n/count)*Math.PI*2+index*.7;
              const distance=t*(45+index*12),px=x+Math.cos(angle)*distance,py=y+Math.sin(angle)*distance-t*50+t*t*70;
              ctx.globalAlpha=alpha*.85;ctx.fillStyle=color;ctx.fillRect(px-2,py-2,4,4);
            }
          }
        }
      }
      ctx.globalAlpha=1;
    }
    if(bursts.length) raf=requestAnimationFrame(render);
  };
  return {
    emit(event:FeedbackEvent) {
      if(disposed||!ctx||["move","rotate","hold","start","countdown"].includes(event.kind)) return;
      bursts.push({event,at:performance.now()});bursts=bursts.slice(-6);
      if(!raf) raf=requestAnimationFrame(render);
    },
    clear() {bursts=[];cancelAnimationFrame(raf);raf=0;if(ctx) {ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);}},
    dispose() {this.clear();disposed=true;},
  };
}
