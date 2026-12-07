import { fits } from "./collision";
import { HEIGHT, WIDTH, type Spin, type State } from "./types";

// Detect BEFORE stamping/clearing the board. A zero-distance drop keeps the
// rotation; successful translations (including gravity) cancel it.
export function detectSpin(s: State): Spin | null {
  if(!s.rotation || s.active.kind === "O") return null;
  const p=s.active;
  const occupied=(x:number,y:number)=>x<0 || x>=WIDTH || y<0 || y>=HEIGHT || Boolean(s.board[y][x]);
  if(p.kind === "T") {
    const corners=[[0,0],[2,0],[2,2],[0,2]].map(([x,y])=>occupied(p.x+x,p.y+y));
    if(corners.filter(Boolean).length>=3) {
      const fronts=[[0,1],[1,2],[2,3],[3,0]][p.rotation];
      const upgraded=!s.rotation.halfTurn && s.rotation.kick===4;
      return {kind:"T",mini:!upgraded && !fronts.every(index=>corners[index])};
    }
  }
  // All-Mini+: other pieces and non-three-corner T use immobility.
  const immobile=[[-1,0],[1,0],[0,-1],[0,1]].every(([x,y])=>!fits(s,{...p,x:p.x+x,y:p.y+y}));
  return immobile ? {kind:p.kind,mini:true} : null;
}
