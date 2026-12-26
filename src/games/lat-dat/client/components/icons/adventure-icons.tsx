import type { AdventureCut, AdventureTop } from "../../../logic/look";

const ink = "#284460";
const frame = {width: 42, height: 42, viewBox: "0 0 48 48", "aria-hidden": true, stroke: ink, strokeWidth: 2, strokeLinejoin: "round"} as const;

export function AdventureTopIcon({style, color}: {style: AdventureTop; color: string}) {
  const robe = style === "winter" || style === "flame";
  const scout = style === "scout" || style === "scarf" || style === "cape";
  const plated = style === "senju" || style === "war" || style === "frost";
  if (style === "sling") return <svg {...frame} fill={color}>
    <path d="M14 9H19V18H29V9H34V37H14Z"/>
    <path d="M16 9L34 35" stroke="#f4c783" strokeWidth="4"/>
    <circle fill="#f5b738" cx="31" cy="19" r="2"/>
  </svg>;
  return <svg {...frame} fill={scout ? "#f8ebd5" : color}>
    <path d="M15 10H33L42 18L37 25L33 22V38H15V22L11 25L6 18Z"/>
    {scout && <>
      <path d="M15 10L5 18L12 26L15 22V30H20V10ZM33 10L43 18L36 26L33 22V30H28V10Z" fill={color}/>
      <path d="M15 34H33" strokeWidth="4" stroke="#65412c"/>
      {style === "scarf" && <path d="M15 8H33V15H29V28L24 24V16H15Z" fill="#c62639"/>}
      {style === "cape" && <path d="M15 9H33L44 32L32 27L24 15L16 27L4 32Z" fill="#39644e"/>}
    </>}
    {plated && <>
      <path d="M6 18H15V28H6ZM33 18H42V28H33Z"/>
      <path d="M15 30H33M15 34H33M6 23H15M33 23H42" fill="none"/>
      {style === "frost" && <path d="M10 9Q17 5 24 11Q32 5 38 9L34 18L24 16L14 18Z" fill="#fff"/>}
      {style === "war" && <path d="M24 11V29M18 21H30" fill="none"/>}
    </>}
    {robe && <>
      <path d="M17 9L5 17L11 24L15 21L9 39H19L21 9ZM31 9L43 17L37 24L33 21L39 39H29L27 9Z" fill="white"/>
      {style === "flame" ? <path d="M10 38L14 32L16 36L19 31V39H10ZM38 38L34 32L32 36L29 31V39H38Z" stroke="none" fill="#ef4343"/> :
        <path d="M15 11Q24 20 33 11" stroke="#bda6d8" strokeWidth="5" fill="none"/>}
    </>}
    {style === "sailor" && <path d="M14 11L24 23L34 11M15 24H33M15 33H33" fill="none" strokeWidth="3"/>}
  </svg>;
}

export function AdventureCutIcon({style,color}: {style: AdventureCut; color: string}) {
  if (style === "chart" || style === "fringe") return <svg {...frame} fill={color}>
    <path d="M14 12H34L40 34H8Z"/>
    {style === "chart" ? <circle cx="31" cy="25" r="4.5" fill="white"/> : <>
      <path d="M14 15H34" stroke="#91e8dd" strokeWidth="4"/>
      <path d="M9 35H39" strokeWidth="6" strokeDasharray="2 2" stroke="#dec1f1"/>
    </>}
  </svg>;
  return <svg {...frame} fill={color}>
    <path d="M13 10H35L37 38H28L24 24L20 38H11Z"/>
    {style === "harness" ? <path d="M13 14H35M13 21L22 25M35 21L26 25M11 32H20M28 32H37" stroke="#674433" strokeWidth="4"/> :
      style === "sash" ? <path d="M13 14H35L32 24M11 33H20M28 33H37" stroke="#b7ebe6" strokeWidth="5" fill="none"/> :
      <path d="M12 29H21M12 33H21M27 29H36M27 33H36" stroke="white"/>}
  </svg>;
}
