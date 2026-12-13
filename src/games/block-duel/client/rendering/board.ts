import { cells, type Kind } from "../../logic/pieces";
import { ghost, HIDDEN, HEIGHT, WIDTH, type Block, type State } from "../../logic/engine";
export const COLORS: Record<Kind,string> = {I:"#5fdbeb",J:"#688bff",L:"#ffa851",O:"#ffcf4b",S:"#79d98d",T:"#c599f5",Z:"#ff7a87"};
const UNIT = 30;
function tile(ctx:CanvasRenderingContext2D,x:number,y:number,kind:Block,outline=false) {
  const px=x*UNIT,py=(y-HIDDEN)*UNIT;
  if(y<HIDDEN) return;
  const color=kind==="G" ? "#8993a9" : COLORS[kind];
  if(outline) {ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.strokeRect(px+3,py+3,UNIT-6,UNIT-6);return;}
  ctx.fillStyle=color;ctx.fillRect(px+1,py+1,UNIT-2,UNIT-2);
  ctx.fillStyle="rgba(255,255,255,.28)";ctx.fillRect(px+3,py+3,UNIT-6,3);
  ctx.fillStyle="rgba(0,0,0,.16)";ctx.fillRect(px+3,py+UNIT-5,UNIT-6,3);
}
export type BoardView = Pick<State,"board" | "active" | "status">;
type LastPaint = BoardView & { showGhost: boolean; dpr: number };
const lastPaint = new WeakMap<HTMLCanvasElement, LastPaint>();

// Board and active piece mutate in place. Keep our own copies, not references.
function unchanged(last: LastPaint, next: BoardView) {
  const a = last.active, b = next.active;
  if (last.status !== next.status || a.kind !== b.kind || a.x !== b.x || a.y !== b.y || a.rotation !== b.rotation) return false;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) if (last.board[y][x] !== next.board[y][x]) return false;
  }
  return true;
}

export function drawBoard(canvas:HTMLCanvasElement,s:BoardView,showGhost=true) {
  const ctx=canvas.getContext("2d");if(!ctx) return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const width = Math.round(WIDTH * UNIT * dpr);
  const height = Math.round((HEIGHT-HIDDEN) * UNIT * dpr);
  const last = lastPaint.get(canvas);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  } else if (last && last.showGhost === showGhost && last.dpr === dpr && unchanged(last, s)) return;
  lastPaint.set(canvas, {
    dpr, showGhost, status: s.status, active: { ...s.active }, board: s.board.map(row => row.slice()),
  });
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle="#151725";ctx.fillRect(0,0,300,600);
  ctx.strokeStyle="#26293c";ctx.lineWidth=.6;
  for(let x=0;x<=WIDTH;x++) {ctx.beginPath();ctx.moveTo(x*UNIT,0);ctx.lineTo(x*UNIT,600);ctx.stroke();}
  for(let y=0;y<=20;y++) {ctx.beginPath();ctx.moveTo(0,y*UNIT);ctx.lineTo(300,y*UNIT);ctx.stroke();}
  s.board.forEach((row,y)=>row.forEach((kind,x)=>{if(kind) tile(ctx,x,y,kind);}));
  if(s.status!=="lost" && s.status!=="won") {
    if(showGhost) {
      const landing=ghost(s);
      for(const [x,y] of cells(landing.kind,landing.rotation)) tile(ctx,x+landing.x,y+landing.y,landing.kind,true);
    }
    for(const [x,y] of cells(s.active.kind,s.active.rotation)) tile(ctx,x+s.active.x,y+s.active.y,s.active.kind);
  }
}
