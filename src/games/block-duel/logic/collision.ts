import { cells } from "./pieces";
import { HEIGHT, WIDTH, type Piece, type State } from "./types";

export function fits(s: Pick<State,"board">, p: Piece) {
  return cells(p.kind,p.rotation).every(([dx,dy])=>{
    const x=p.x+dx, y=p.y+dy;
    return x>=0 && x<WIDTH && y>=0 && y<HEIGHT && !s.board[y][x];
  });
}
export function ghost(s: Pick<State,"board"|"active">): Piece {
  const p={...s.active};
  while(fits(s,{...p,y:p.y+1})) p.y++;
  return p;
}
