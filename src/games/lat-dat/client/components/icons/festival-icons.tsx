import type { FestivalHat, FestivalTop, FestivalCut } from "../../../logic/festival-pieces";
import { riders } from "../../rendering/characters/doll/rider-marks";

const ink = "#25395a",
  gold = "#ffd04d",
  cream = "#fff8ea",
  red = "#e8324a",
  green = "#30b28f";
const frame = {
  width: 42,
  height: 42,
  viewBox: "0 0 48 48",
  "aria-hidden": true,
  stroke: ink,
  strokeWidth: 1.8,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;
const star = "M24 13L27 20L35 20L29 25L31 33L24 29L17 33L19 25L13 20L21 20Z";

function Flower({ color }: { color: string }) {
  return (
    <g fill={color}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="24" cy="15" rx="6" ry="9" transform={`rotate(${a} 24 24)`} />
      ))}
      <circle cx="24" cy="24" r="5" fill={gold} />
    </g>
  );
}

export function FestivalHatIcon({ hat, color }: { hat: FestivalHat; color: string }) {
  const rider = hat === "grab" || hat === "be" || hat === "sm" ? riders[hat] : null;
  if (rider || hat === "fire" || hat === "pith")
    return (
      <svg {...frame} fill={rider?.shell ?? (hat === "fire" ? red : "#627d46")}>
        <path d="M6 31V26C6 2 42 2 42 26V31ZM4 31H44V36H4Z" />
        {rider ? (
          <text
            x="24"
            y="26"
            textAnchor="middle"
            fill={rider.ink}
            stroke="none"
            fontSize={hat === "be" ? 16 : hat === "sm" ? 7 : 12}
            fontWeight="900"
          >
            {rider.label}
          </text>
        ) : (
          <path d={star} fill={gold} transform="translate(6 3) scale(.75)" />
        )}
      </svg>
    );
  return (
    <svg {...frame} fill={color}>
      {hat === "turban" ? (
        <>
          <rect x="6" y="11" width="36" height="24" rx="7" />
          <path d="M7 18H41M7 26H41" stroke={gold} strokeWidth="4" />
          <circle cx="24" cy="22" r="5" fill={gold} />
        </>
      ) : hat === "flat" ? (
        <>
          <path d="M8 23L11 39M40 23L37 39" stroke={red} strokeWidth="3" />
          <path d="M12 21L15 10H33L36 21" fill="#db9a53" />
          <ellipse cx="24" cy="22" rx="22" ry="6" fill="#f7cd7c" />
        </>
      ) : hat === "frog" ? (
        <g fill="#84d952">
          <path d="M6 36Q4 10 24 14Q44 10 42 36Z" />
          {[13, 35].map((x) => (
            <g key={x}>
              <circle cx={x} cy="16" r="8" />
              <circle cx={x} cy="16" r="5" fill={cream} />
              <circle cx={x} cy="16" r="2" fill={ink} />
            </g>
          ))}
          <path d="M20 28Q24 32 28 28" fill="none" />
        </g>
      ) : hat === "witch" ? (
        <>
          <path d="M10 34L23 8L37 4L31 15L38 34Z" />
          <ellipse cx="24" cy="35" rx="21" ry="5" fill="#603877" />
          <circle cx="24" cy="28" r="4" fill={gold} />
        </>
      ) : hat === "hood" ? (
        <path d="M7 39C2 20 10 5 24 5C38 5 46 20 41 39L35 36Q38 17 24 18Q10 17 13 36Z" fill={red} />
      ) : hat === "forest" ? (
        <>
          <rect x="4" y="24" width="40" height="9" rx="4" fill="#994f38" />
          <path d="M24 25Q10 24 10 10Q23 10 24 25Q25 10 38 10Q38 24 24 25" fill={green} />
        </>
      ) : hat === "peach" || hat === "apricot" ? (
        <Flower color={hat === "peach" ? "#ff98b6" : "#fff478"} />
      ) : (
        <>
          <path d="M8 37L4 14L16 24L24 8L32 24L44 14L40 37Z" fill={hat === "apple" ? cream : gold} />
          <circle cx="24" cy="26" r="6" fill={hat === "apple" ? red : hat === "glass" ? "#52ceff" : "#ba88ff"} />
          {hat === "moon" && <circle cx="27" cy="24" r="5" fill={gold} stroke="none" />}
        </>
      )}
    </svg>
  );
}

export function FestivalTopIcon({ top, color }: { top: FestivalTop; color: string }) {
  const rider = top === "grab" || top === "be" || top === "sm" ? riders[top] : null;
  const apron = top === "bread" || top === "coffee";
  const short = apron || top === "star" || top === "melon" || top === "football" || top === "forest" || top === "tam";
  return (
    <svg {...frame} fill={apron ? cream : color}>
      <path
        d={
          short
            ? "M15 7Q24 14 33 7L45 17L38 24L34 21V41H14V21L10 24L3 17Z"
            : "M15 7Q24 14 33 7L42 14L46 35L37 36L34 22V41H14V22L11 36L2 35L6 14Z"
        }
      />
      {rider ? (
        <>
          <path d="M15 9L11 18M33 9L37 18M13 33H35" stroke={rider.ink} strokeWidth="3" />
          <text
            x="24"
            y="26"
            stroke="none"
            fill={rider.ink}
            textAnchor="middle"
            fontSize={top === "sm" ? 5 : 9}
            fontWeight="900"
          >
            {rider.label}
          </text>
        </>
      ) : top === "baba" ? (
        <>
          <path d="M17 9V32M31 9V26" stroke={cream} strokeWidth="5" />
          <path d="M17 9V32M31 9V26" strokeDasharray="3 2" strokeWidth="4" />
          <path d="M24 16V39" strokeDasharray="1 4" stroke={cream} />
        </>
      ) : top === "melon" ? (
        <path d="M15 20A9 10 0 0 0 33 20Z" fill={red} stroke={green} strokeWidth="3" />
      ) : top === "star" || top === "witch" ? (
        <path
          d={star}
          fill={gold}
          stroke={top === "witch" ? cream : gold}
          transform={top === "witch" ? "translate(6 4) scale(.7)" : undefined}
        />
      ) : top === "pupil" || top === "hood" ? (
        <path d="M14 8L24 16L34 8L30 17L26 20L29 31L23 27L19 31L22 20L18 17Z" fill={top === "hood" ? cream : red} />
      ) : top === "football" ? (
        <text x="24" y="30" stroke="none" fill={cream} textAnchor="middle" fontWeight="900" fontSize="15">
          10
        </text>
      ) : apron ? (
        <>
          <path d="M16 10H19V18H29V10H32V20L35 40H13L16 20Z" fill={color} />
          {top === "bread" ? (
            <ellipse cx="24" cy="29" rx="4" ry="9" transform="rotate(40 24 29)" fill={gold} />
          ) : (
            <path d="M18 25H30V32Q24 38 18 32Z" fill={cream} />
          )}
        </>
      ) : top === "fire" ? (
        <path d="M6 18H42M14 32H34" stroke="#e9fa4c" strokeWidth="4" />
      ) : top === "doctor" ? (
        <path d="M17 9V19Q17 25 23 25Q29 25 29 19V10M23 25V32H29" fill="none" stroke="#148299" strokeWidth="3" />
      ) : top === "army" || top === "frog" ? (
        <path
          d={top === "army" ? "M15 19H21V25H15ZM27 19H33V25H27ZM14 35H34" : "M17 18H31M17 24H31M17 30H31"}
          stroke={gold}
          strokeWidth="3"
        />
      ) : top === "forest" ? (
        <path d="M16 36L33 10" stroke="#87482a" strokeWidth="6" />
      ) : top === "glass" || top === "snow" || top === "moon" ? (
        <>
          <path d="M14 9L24 23L34 9" stroke={cream} strokeWidth="5" />
          <circle
            cx="24"
            cy="24"
            r="6"
            fill={top === "snow" ? red : top === "glass" ? "#34bded" : "#c195ff"}
            stroke={gold}
          />
        </>
      ) : (
        <>
          {(top === "tam" || top === "four") && <path d="M14 13L24 40L34 13Z" fill={top === "tam" ? cream : red} />}
          <g transform="translate(12 13) scale(.4)">
            <Flower color={top === "tet" ? gold : cream} />
          </g>
        </>
      )}
    </svg>
  );
}

export function FestivalCutIcon({ cut, color }: { cut: FestivalCut; color: string }) {
  const skirt = cut === "gown" || cut === "skirt" || cut === "bell";
  return (
    <svg {...frame} fill={color}>
      {skirt ? (
        <>
          <path d={cut === "skirt" ? "M14 8H34L38 40H10Z" : "M15 8H33Q34 25 44 39H4Q14 25 15 8Z"} />
          <path d="M10 35H38" stroke={gold} strokeWidth="3" />
          {cut === "gown" && <path d="M9 27Q24 33 39 27" fill="none" stroke={cream} strokeWidth="4" />}
          {cut === "skirt" && <path d="M14 12H34M17 12L15 29" stroke={green} strokeWidth="4" />}
        </>
      ) : (
        <>
          <path d={cut === "summer" ? "M12 10H36L40 34H26L24 23L22 34H8Z" : "M12 7H36L38 41H26L24 23L22 41H10Z"} />
          {cut === "silk" ? (
            <path d="M15 7H33V33H15Z" fill={red} />
          ) : (
            <path d="M11 28H22M26 28H37" stroke={cut === "summer" ? cream : "#d7ff4d"} strokeWidth="4" />
          )}
        </>
      )}
    </svg>
  );
}
