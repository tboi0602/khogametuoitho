import type { extraHat, salonStyle } from "../../../logic/look";

const ink = "#244262";
const frame = { width: 42, height: 42, viewBox: "0 0 48 48", "aria-hidden": true, stroke: ink, strokeWidth: 2 };

export function GlassesIcon({index}: {index: number}) {
  if (!index) return <svg {...frame} fill="none"><circle cx="24" cy="24" r="14" strokeDasharray="4 3"/><path d="M14 34L34 14"/></svg>;
  return <svg {...frame} fill={index === 4 ? "#ff7099" : index === 3 || index === 6 ? "#487894" : "#fff"}>
    {index !== 8 && <path d="M18 23Q24 18 30 23" fill="none"/>}
    {(index === 8 ? [1] : [-1,1]).map(s=><g key={s} transform={`translate(${24+s*11} 24) scale(${s} 1)`}>
      {index === 4 ? <path d="M0 8C-20 -6 -6 -11 0 -5C6 -11 20 -6 0 8Z"/> :
       index === 7 ? <path d="M0 -10L3 -3L10 -2L5 3L6 9L0 6L-6 9L-5 3L-10 -2L-3 -3Z"/> :
       index === 5 ? <path d="M-9 -1Q-8 -6 10 -9Q10 8-2 6Q-9 5 -9 -1Z"/> :
       index === 6 ? <path d="M-8 -5Q7 -10 9 -3Q10 10 0 8Q-10 5 -8 -5Z"/> :
       <rect x="-9" y="-8" width="18" height="16" rx={index === 2 || index === 3 ? 3 : 9}/>}
      {index === 8 && <path d="M8 3Q10 19 -8 15" fill="none"/>}
    </g>)}
  </svg>;
}

export function StreetHatIcon({hat,shirt}: {hat: ReturnType<typeof extraHat>;shirt:string}) {
  if (hat === "Mũ cao bồi trắng") return <svg {...frame} fill="#fffdfb">
    <path d="M11 31L15 12L24 15L33 12L37 31Z"/><path d="M12 24H36" stroke="#876cba" strokeWidth="5"/>
    <path d="M3 23Q24 34 45 23Q42 37 24 37Q6 37 3 23Z"/>
  </svg>;
  if (hat === "Khăn kính xạ thủ") return <svg {...frame} fill="#ebbc55">
    <path d="M6 32Q8 3 24 8Q40 4 42 32Z"/><path d="M6 25H42"/>
    <circle cx="16" cy="23" r="7" fill="#86d4ef"/><circle cx="32" cy="23" r="7" fill="#86d4ef"/>
  </svg>;
  const hard = hat === "Mũ bảo hộ", train = hat === "Mũ trưởng tàu";
  return <svg {...frame} fill={hard ? "#ffbd25" : train ? "#38568c" : shirt}>
    {hat === "Tai thỏ" ? [-1,1].map(s=><ellipse key={s} cx={24+s*9} cy="24" rx="6" ry="16" fill="#ffb2bf" transform={`rotate(${s*14} ${24+s*9} 24)`}/>) :
      hat === "Nơ đỏ" ? <path fill="#ed354b" d="M5 11Q12 8 24 21Q37 9 43 11V37Q37 39 24 27Q11 40 5 37Z"/> :
      hat === "Cao bồi" || hat === "Mũ ảo thuật" ? <g fill={hat === "Cao bồi" ? "#b66833" : "#503e67"}><path d={hat === "Cao bồi" ? "M10 30L15 14H33L38 30Z":"M12 32L10 9H38L36 32Z"}/><path d="M11 26H37" stroke="#ffbc4b" strokeWidth="4"/><ellipse cx="24" cy="32" rx="21" ry="4"/></g> :
      <g transform={hat === "Lưỡi trai ngược" ? "translate(48) scale(-1 1)" : undefined}><path d={train ? "M5 29L3 12H39L36 29Z":"M5 29C4 4 35 4 36 29Z"}/><path d="M4 29H37L44 34H25Z" fill={hard?"#ffbe36":ink}/><circle cx="26" cy="20" r="4" fill={train?"#ffbb25":"white"}/></g>}
  </svg>;
}

const fringe: Record<ReturnType<typeof salonStyle>, string> = {
  "Layer mai dài":"M9 37Q1 5 23 8Q46 6 39 37L33 25L23 18L15 23Z",
  "Mái xéo dài":"M8 40Q3 4 22 8Q45 3 40 40L31 38L28 20L16 30L17 23L13 38Z",
  "Bob tỉa đuôi":"M4 33Q9 29 8 19Q9 7 24 8Q40 5 40 24Q40 30 45 33L34 31L29 18L15 23L13 32Z",
  "Tóc bồng ngắn":"M9 28Q3 16 11 15Q9 7 20 9Q28 4 33 10Q42 13 40 26Q27 20 23 23Q18 21 9 28Z",
  "Side part 6/4":"M9 28Q4 5 23 8Q41 5 39 27Q26 27 17 16Q16 24 9 28Z",
  "Undercut rẽ ngôi 6/4":"M9 23Q7 7 26 8Q43 9 38 24Q32 23 27 15Q26 23 13 29L16 21Z",
  "Undercut vuốt dựng":"M11 20Q7 10 14 4Q23 9 35 5Q43 15 36 20Z",
  "Xoăn sóng ngắn":"M8 30Q1 23 7 16Q8 7 16 11Q23 2 29 9Q39 6 39 16Q46 22 40 30Q33 17 28 22Q22 26 18 20Q13 19 8 30Z",
  "Tóc xù tròn":"M8 33C-3 28 4 18 6 17Q1 9 15 8Q21 0 29 7Q42 4 41 18Q48 26 39 33Q32 12 8 33Z",
  "Buzz cut":"M11 23Q24 3 37 23Q24 17 11 23Z",
  "Mullet":"M9 40Q1 5 23 9Q43 6 39 40L35 37L32 21L14 21L13 36Z",
  "Tết đôi":"M8 21Q12 5 24 9Q36 5 40 21Q28 21 24 15Q16 22 8 21Z",
  "Búi thấp":"M10 29Q4 6 27 9Q43 9 38 30Q28 12 22 16Q19 22 10 29Z",
  "French crop":"M10 23Q7 9 24 9Q41 9 38 23Z",
};
export function SalonIcon({style,hair,skin}:{style: ReturnType<typeof salonStyle>;hair:string;skin:string}){
  return <svg {...frame} fill={hair}>
    {style === "Búi thấp" && <circle cx="35" cy="34" r="8"/>}
    <circle cx="24" cy="27" r="12" fill={skin}/>
    <path d={fringe[style]}/>
    {style === "Tết đôi" && [-1,1].flatMap(s=>[0,1,2].map(i=><ellipse key={s*4+i} cx={24+s*15} cy={24+i*6} rx="3.5" ry="4"/>))}
  </svg>;
}
