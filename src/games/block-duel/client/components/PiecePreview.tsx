import {cells,type Kind} from "../../logic/pieces";
import {COLORS} from "../rendering/board";
export default function PiecePreview({kind,dim=false}:{kind:Kind|null;dim?:boolean}) {
  const points=kind ? cells(kind) : [];
  const minX=Math.min(...points.map(([x])=>x)), maxX=Math.max(...points.map(([x])=>x));
  const minY=Math.min(...points.map(([,y])=>y));
  const offset=(4-(maxX-minX+1))/2;
  return <svg viewBox="0 0 100 50" role="img" aria-label={kind ? `Khối ${kind}` : "Chưa giữ khối"} style={{opacity:dim ? .4 : 1}}>{points.map(([x,y])=><rect key={`${x}-${y}`} x={(x-minX+offset)*25+1} y={(y-minY)*25+1} width="23" height="23" rx="1" fill={COLORS[kind!]}/>)}</svg>;
}
