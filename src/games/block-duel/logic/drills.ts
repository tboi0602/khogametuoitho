import { HEIGHT, HIDDEN, type Drill, type State } from "./types";

export const DRILLS: Record<Drill,{label:string;rotation:"cw"|"ccw"|"rotate180";description:string}> = {
  none:{label:"Bàn trống",rotation:"cw",description:"Luyện xếp khối tự do."},
  "t-double":{label:"T-Spin Double",rotation:"cw",description:"Xuống mềm → xoay phải → thả chốt."},
  "l-double":{label:"L-Spin Double · 180°",rotation:"rotate180",description:"Xuống mềm → xoay 180° → thả chốt."},
  "j-double":{label:"J-Spin Double · 180°",rotation:"rotate180",description:"Xuống mềm → xoay 180° → thả chốt."},
  "z-double":{label:"Z-Spin Double · xoay trái",rotation:"ccw",description:"Xuống mềm → xoay trái → thả chốt."},
};

// Fixed, playable stack examples rather than scripted clears. Same engine,
// collision, rotation and input as a regular practice session.
export function applyDrill(s: State, drill: Drill) {
  if(drill==="none") return;
  if(drill==="t-double") {
    s.board[HEIGHT-3]=[null,null,null,"J",null,null,null,null,null,null];
    s.board[HEIGHT-2]=["J","J","J",null,null,null,"J","J","J","J"];
    s.board[HEIGHT-1]=["J","J","J","J",null,"J","J","J","J","J"];
    s.active={kind:"T",x:3,y:HIDDEN,rotation:1};
  } else if(drill==="z-double") {
    s.board[HEIGHT-3]=["J","J","J",null,null,null,null,null,null,null];
    s.board[HEIGHT-2]=["J","J","J",null,null,"J","J","J","J","J"];
    s.board[HEIGHT-1]=["J","J","J","J",null,null,"J","J","J","J"];
    s.active={kind:"Z",x:4,y:HIDDEN,rotation:3};
  } else {
    s.board[HEIGHT-3]=[null,null,null,null,null,null,"S","S","S","S"];
    s.board[HEIGHT-2]=["S","S","S","S","S",null,"S","S","S","S"];
    s.board[HEIGHT-1]=["S","S","S","S","S",null,null,"S","S","S"];
    s.active={kind:"L",x:4,y:HIDDEN,rotation:3};
    if(drill==="j-double") {
      s.board=s.board.map(row=>[...row].reverse());
      s.active={kind:"J",x:3,y:HIDDEN,rotation:1};
    }
  }
  s.lowest=s.active.y;
}
