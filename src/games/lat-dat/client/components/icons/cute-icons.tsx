import type { ReactNode } from "react";
import type { CuteCut, CuteHair, CuteTop } from "../../../logic/look";

type Palette = { skin: string; hair: string; shirt: string; pants: string };

const INK = "#244262";

function frame(children: ReactNode) {
  return (
    <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true" fill="none">
      {children}
    </svg>
  );
}

export function CuteHairIcon({ style, colors }: { style: CuteHair; colors: Palette }) {
  const { skin, hair } = colors;
  const head = <circle cx="24" cy="27" r="12" fill={skin} stroke={INK} strokeWidth="2.2" />;
  switch (style) {
    case "Two-block Hàn":
      return frame(
        <>
          {head}
          <path d="M11 26c0-9 5.5-15 13-15s13 6 13 15c-2.5-3.2-5.5-5-9-5 .8 3.2-1 5.8-4 6.2-.5-2.8-2-4.6-4.5-5.2-3 .5-6 1.8-8.5 4Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case "Tóc xù cute":
      return frame(
        <>
          <path d="M24 12c1-4 4-6 7-5-2 2-3 4-3 6" stroke={hair} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 12c1-4 4-6 7-5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          {head}
          <path d="M11 26c.5-9 5.5-15 13-15s12.5 6 13 15c-3-3-5.5-4.5-8.5-3.5-1.8 2.4-4.2 2.4-6 0-3-1-6 .5-11.5 3.5Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case "Vuốt năng động":
      return frame(
        <>
          {head}
          <path d="M12 24c0-7.5 3.5-15 12-16 8-1 12 6.5 12 16-3.5-4-7.5-5.5-12-5.5S15.5 20 12 24Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M17 13.5c3.5-2 10-2 14 0" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
        </>,
      );
    case "Hai chùm nơ":
      return frame(
        <>
          <path d="M11 21c-5 2-6 11-3 16 3-1 5-4 5-8Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M37 21c5 2 6 11 3 16-3-1-5-4-5-8Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M11 35V24c0-8 5.5-13 13-13s13 5 13 13v11h-6V24H17v11h-6Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {head}
          <path d="M12 23c1-6.5 5.5-11 12-11s11 4.5 12 11c-3.5-2-7.5-3-12-3s-8.5 1-12 3Z" fill={hair} stroke={INK} strokeWidth="2.1" />
          <circle cx="11.5" cy="18" r="3" fill="#f37f8e" stroke={INK} strokeWidth="1.5" />
          <circle cx="36.5" cy="18" r="3" fill="#f37f8e" stroke={INK} strokeWidth="1.5" />
        </>,
      );
    case "Búi Na Tra":
      return frame(
        <>
          <circle cx="12" cy="13.5" r="5" fill={hair} stroke={INK} strokeWidth="2.2" />
          <circle cx="36" cy="13.5" r="5" fill={hair} stroke={INK} strokeWidth="2.2" />
          {head}
          <path d="M12 25c0-7.5 5-13 12-13s12 5.5 12 13c-3.5-2.5-7.5-3.5-12-3.5S15.5 22.5 12 25Z" fill={hair} stroke={INK} strokeWidth="2.2" />
          <circle cx="14" cy="18" r="2.3" fill="#ff93a6" stroke={INK} strokeWidth="1.4" />
          <circle cx="34" cy="18" r="2.3" fill="#ff93a6" stroke={INK} strokeWidth="1.4" />
        </>,
      );
    case "Mái thưa công chúa":
      return frame(
        <>
          <path d="M10 41V24c0-9 6-14 14-14s14 5 14 14v17c-2.5 1.5-5 1-6.5 0V24h-15v17c-1.5 1-4 1.5-6.5 0Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 23.5c2-6 6-9.5 12-9.5s10 3.5 12 9.5c-4-2-8-2.5-12-2.5s-8 .5-12 2.5Z" fill={hair} stroke={INK} strokeWidth="2" />
          <circle cx="33" cy="15.5" r="2.8" fill="#f78ca2" stroke={INK} strokeWidth="1.4" />
        </>,
      );
    case "Tết bím dài":
      return frame(
        <>
          {[-1, 1].flatMap((s) =>
            [0, 1, 2].map((i) => (
              <ellipse key={`${s}-${i}`} cx={24 + s * 14.5} cy={25 + i * 5.8} rx="3.4" ry="3.8" fill={hair} stroke={INK} strokeWidth="1.8" />
            )),
          )}
          {head}
          <path d="M12 24c0-7.5 5-12.5 12-12.5s12 5 12 12.5c-3.5-2.5-7.5-3.5-12-3.5S15.5 21.5 12 24Z" fill={hair} stroke={INK} strokeWidth="2.2" />
          <circle cx="9.5" cy="40" r="2.4" fill="#f37f8e" stroke={INK} strokeWidth="1.4" />
          <circle cx="38.5" cy="40" r="2.4" fill="#f37f8e" stroke={INK} strokeWidth="1.4" />
        </>,
      );
  }
}

const TEE_PATH = "M15 11h18l8 7-4 6-4-3v17H15V21l-4 3-4-6Z";

export function CuteTopIcon({ style, colors }: { style: CuteTop; colors: Palette }) {
  const { shirt, pants } = colors;
  switch (style) {
    case "sailorBow":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16 11l8 10 8-10Z" fill="#29395a" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 21l-4.5-2.5v5L24 21Zm0 0 4.5-2.5v5L24 21Z" fill="#f07c8c" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </>,
      );
    case "bunnyHoodie":
      return frame(
        <>
          <ellipse cx="18" cy="10" rx="3" ry="6.5" fill={shirt} stroke={INK} strokeWidth="1.8" transform="rotate(-14 18 10)" />
          <ellipse cx="30" cy="10" rx="3" ry="6.5" fill={shirt} stroke={INK} strokeWidth="1.8" transform="rotate(14 30 10)" />
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M21 15v9M27 15v9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="18.5" y="27" width="11" height="6.5" rx="2.5" fill={shirt} stroke={INK} strokeWidth="1.7" />
        </>,
      );
    case "cardigan":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M19 11l5 13 5-13Z" fill="#fffdf8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 24v14" stroke={INK} strokeWidth="2" />
          <circle cx="24" cy="19" r="2.6" fill="#f07c8c" stroke={INK} strokeWidth="1.4" />
        </>,
      );
    case "princess":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 13c3 4.5 6 4.5 9 1.5 3 3 6 3 9-1.5" fill="#fffdf8" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <rect x="15" y="31" width="18" height="4.5" fill="#f07c8c" stroke={INK} strokeWidth="1.6" />
        </>,
      );
    case "varsity":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 11 7 18l4 6 4-3Zm18 0 8 7-4 6-4-3Z" fill="#f5f0e4" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="21" y="12" width="6" height="26" fill="#fffdf8" stroke={INK} strokeWidth="1.7" />
          <circle cx="19" cy="21" r="1.4" fill="#fff" />
          <circle cx="19" cy="28" r="1.4" fill="#fff" />
        </>,
      );
    case "vestShirt":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 11 7 18l4 6 4-3Zm18 0 8 7-4 6-4-3Z" fill="#fffdf8" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M19 11l5 10 5-10Z" fill="#fffdf8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 14l-2 7 2 3 2-3Z" fill={pants} stroke={INK} strokeWidth="1.4" />
        </>,
      );
    case "streetHoodie":
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 11c2 4 10 4 12 0" stroke={INK} strokeWidth="2.2" />
          <path d="M21 15v8M27 15v8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <rect x="18" y="27" width="12" height="7" rx="2" fill="#fffdf8" fillOpacity="0.25" stroke={INK} strokeWidth="1.7" />
        </>,
      );
  }
}

export function CuteCutIcon({ style, colors }: { style: CuteCut; colors: Palette }) {
  const { pants, shirt } = colors;
  switch (style) {
    case "pleated":
      return frame(
        <>
          <rect x="15" y="29" width="6" height="10" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
          <rect x="27" y="29" width="6" height="10" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
          <path d="M14 11h20l6 19H8Z" fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M19 13l-2 17M24 13v17M29 13l2 17" stroke={INK} strokeWidth="1.5" opacity="0.55" />
          <rect x="13.5" y="36" width="8.5" height="4.5" rx="2" fill="#3a2e38" stroke={INK} strokeWidth="1.6" />
          <rect x="26" y="36" width="8.5" height="4.5" rx="2" fill="#3a2e38" stroke={INK} strokeWidth="1.6" />
        </>,
      );
    case "ruffleSkirt":
      return frame(
        <>
          <path d="M9 28c2 4 6 4 7.5 1 2 3 5.5 3 7.5 0 2 3 5.5 3 7.5 0 1.5 3 5.5 3 7.5-1H9Z" fill="#fffdf8" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M14 10h20l6 18H8Z" fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="14" y="36" width="8" height="4.5" rx="2" fill="#3a2e38" stroke={INK} strokeWidth="1.6" />
          <rect x="26" y="36" width="8" height="4.5" rx="2" fill="#3a2e38" stroke={INK} strokeWidth="1.6" />
        </>,
      );
    case "sportShorts":
      return frame(
        <>
          <rect x="14" y="25" width="7" height="12" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
          <rect x="27" y="25" width="7" height="12" rx="2" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
          <path d="M13 10h22l2 16H27l-3-6-3 6H11Z" fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="12" y="34" width="10" height="5.5" rx="2.5" fill={shirt} stroke={INK} strokeWidth="1.8" />
          <rect x="26" y="34" width="10" height="5.5" rx="2.5" fill={shirt} stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case "jogger":
      return frame(
        <>
          <path d="M13 10h22l1 25h-8l-4-12-4 12h-8Z" fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="10.5" y="34" width="10.5" height="6" rx="2.5" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
          <rect x="27" y="34" width="10.5" height="6" rx="2.5" fill="#fffdf8" stroke={INK} strokeWidth="1.9" />
        </>,
      );
  }
}
