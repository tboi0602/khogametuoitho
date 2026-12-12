import type {State} from "../logic/types";
import {placements,type Placement} from "./environment";
import {score} from "./policy";

export type SearchOptions={depth:number;width:number};
export const DEFAULT_SEARCH:SearchOptions={depth:3,width:8};
export type SearchResult={choiceId:string;ranked:{id:string;value:number}[];depth:number;expanded:number;plannedQuads:number;usedHold:boolean};
type Node={state:State;root:Placement;reward:number;value:number;quads:number};

// Absolute board cost, with a 9-column foundation and the right-hand well.
// This evaluator is separate from the learned weights and file schema.
export function rightWellValue(state:State) {
  if(state.status==="lost") return -100000;
  const heights=Array(10).fill(0) as number[];let holes=0,ready=0,rightFilled=0;
  for(let x=0;x<10;x++) {
    let occupied=false;
    for(let y=0;y<24;y++) {
      if(state.board[y][x]) {if(!occupied) heights[x]=24-y;occupied=true;if(x===9) rightFilled++;}
      else if(occupied) holes++;
    }
  }
  for(const row of state.board) if(!row[9]&&row.slice(0,9).every(Boolean)) ready++;
  const left=heights.slice(0,9),high=Math.max(...heights);
  const rough=left.slice(1).reduce((sum,h,i)=>sum+Math.abs(h-left[i]),0);
  const traps=left.reduce((sum,h,i)=>sum+Math.max(0,Math.min(left[i-1]??24,left[i+1]??24)-h-2),0);
  return -holes*10-left.reduce((a,b)=>a+b,0)*.45-rough*.7-high*.6-traps*1.2
    -rightFilled*3-heights[9]*2+ready*3+(rightFilled===0 ? 4 : 0)
    -Math.max(0,high-12)**2*2+(state.held==="I" ? 1.5 : 0);
}
function narrow(nodes:Node[],width:number) {
  nodes.sort((a,b)=>b.value-a.value);
  const selected:Node[]=[],perRoot=new Map<string,number>(),seen=new Set<string>();
  for(const node of nodes) {
    const key=JSON.stringify([node.state.status,node.state.board,node.state.active.kind,node.state.held,node.state.queue.slice(0,4)]);
    if(seen.has(key)||(perRoot.get(node.root.id)??0)>=Math.max(2,Math.ceil(width/3))) continue;
    seen.add(key);selected.push(node);perRoot.set(node.root.id,(perRoot.get(node.root.id)??0)+1);
    if(selected.length===width) break;
  }
  return selected;
}
export function searchRightWell(state:State,options:SearchOptions=DEFAULT_SEARCH,weights?:readonly number[],rootPreferences?:ReadonlyMap<string,number>,evaluateBoard:(state:State)=>number=rightWellValue):SearchResult {
  if(state.settings.mode!=="practice"||state.status!=="playing") throw new Error("Tìm kiếm chỉ dùng cho ván practice đang chơi.");
  if(!Number.isInteger(options.depth)||options.depth<1||options.depth>4||!Number.isInteger(options.width)||options.width<2||options.width>16) throw new Error("Độ sâu 1–4, độ rộng 2–16.");
  if(state.queue.length<options.depth+1) throw new Error("Không đủ khối tiếp theo được nhìn thấy.");
  if(weights&&(weights.length!==10||!weights.every(Number.isFinite))) throw new Error("Trọng số tìm kiếm không hợp lệ.");
  // Mask every hidden queue entry and PRNG before simulation. Padding is
  // never played within this horizon; even deduplication cannot inspect it.
  const observable=structuredClone(state);
  observable.queue=[...state.queue.slice(0,5),...Array(16-state.queue.slice(0,5).length).fill("O")];
  observable.rng=1;
  let expanded=0;
  const extend=(parent:Node|null,candidate:Placement):Node=>{
    expanded++;
    const lines=candidate.state.lines-(parent?.state.lines??state.lines),quad=lines===4;
    const reward=(parent?.reward??0)+(quad ? 34 : lines*1.2)-(candidate.actions[0]==="hold" ? .05 : 0);
    const learned=rootPreferences ? Math.tanh((rootPreferences.get((parent?.root??candidate).id)??0)/5)*.75 : weights ? Math.tanh(score(candidate.features,weights)/5)*.75 : 0;
    return {state:candidate.state,root:parent?.root??candidate,reward,value:evaluateBoard(candidate.state)+reward+learned,quads:(parent?.quads??0)+(quad ? 1 : 0)};
  };
  let beam=narrow(placements(observable).map(c=>extend(null,c)),options.width),depth=1;
  if(!beam.length) throw new Error("Không có cách đặt hợp lệ.");
  for(;depth<options.depth;depth++) {
    const next:Node[]=[];
    for(const node of beam) {
      if(node.state.status!=="playing") {next.push(node);continue;}
      for(const candidate of placements(node.state)) next.push(extend(node,candidate));
    }
    beam=narrow(next,options.width);
  }
  const best=beam[0],ranked=new Map<string,number>();
  for(const node of beam) if(!ranked.has(node.root.id)) ranked.set(node.root.id,node.value);
  return {choiceId:best.root.id,ranked:[...ranked].map(([id,value])=>({id,value})),depth,expanded,plannedQuads:best.quads,usedHold:best.root.actions[0]==="hold"};
}
