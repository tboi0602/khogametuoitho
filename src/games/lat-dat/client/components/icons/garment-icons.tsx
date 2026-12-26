import type { ReactNode } from "react";

type Palette = { skin: string; hair: string; shirt: string; pants: string };

const INK = "#244262";

function frame(children: ReactNode) {
  return (
    <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true" fill="none">
      {children}
    </svg>
  );
}

const TEE_PATH = "M15 11h18l8 7-4 6-4-3v17H15V21l-4 3-4-6Z";

/** Flat 2D shirt & top icons (matches OUTFITS indices 0..19). */
export function OutfitIcon({ index, colors }: { index: number; colors: Palette }) {
  const { shirt, pants, skin } = colors;
  switch (index) {
    case 0: // Áo thun
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M19 11a5 4 0 0 0 10 0" stroke={INK} strokeWidth="2" />
        </>,
      );
    case 1: // Quần yếm
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 11v12h12V11h3v27H15V11Z" fill={pants} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="20" y="25" width="8" height="6" rx="1.5" fill="#fff8e8" stroke={INK} strokeWidth="1.6" />
        </>,
      );
    case 2: // Khăn quàng
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="16" y="10" width="16" height="7" rx="3" fill={pants} stroke={INK} strokeWidth="2" />
          <path d="M25 16h5v13l-2.5-2-2.5 2Z" fill={pants} stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
        </>,
      );
    case 3: // Áo khoác
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="21" y="12" width="6" height="26" fill="#fff8e8" stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 4: // Áo sọc
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16 20h16M16 26h16M16 32h16" stroke="#fff8e8" strokeWidth="2.8" />
        </>,
      );
    case 5: // Áo bóng chày
      return frame(
        <>
          <path d={TEE_PATH} fill="#fff8e8" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 11 7 18l4 6 4-3Zm18 0 8 7-4 6-4-3Z" fill={shirt} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="3" fill={shirt} />
        </>,
      );
    case 6: // Áo đô đốc
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="11" y="11" width="6" height="4" rx="1.5" fill="#ffd24c" stroke={INK} strokeWidth="1.5" />
          <rect x="31" y="11" width="6" height="4" rx="1.5" fill="#ffd24c" stroke={INK} strokeWidth="1.5" />
          <circle cx="21" cy="22" r="1.6" fill="#ffd24c" />
          <circle cx="27" cy="22" r="1.6" fill="#ffd24c" />
          <circle cx="21" cy="29" r="1.6" fill="#ffd24c" />
          <circle cx="27" cy="29" r="1.6" fill="#ffd24c" />
        </>,
      );
    case 7: // Bộ lặn
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 12v26" stroke="#45e3ff" strokeWidth="2.6" />
          <path d="M15 24h18" stroke="#ffd24c" strokeWidth="2.4" />
        </>,
      );
    case 8: // Tạp dề
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 16h12l2 22H16Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="20" y="25" width="8" height="5" rx="1.5" fill="#e2eef8" stroke={INK} strokeWidth="1.5" />
        </>,
      );
    case 9: // Võ phục
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M19 11l8 15M29 11l-6 11" stroke="#fff8e8" strokeWidth="2.2" />
          <rect x="14" y="27" width="20" height="4.5" rx="1.5" fill={pants} stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 10: // Khăn lửa
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M13 14c4 6 18 6 22 0l-4 10-7-4-7 4Z" fill="#ff9f38" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>,
      );
    case 11: // Áo cánh sen
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 13c3 6 6 6 9 2 3 4 6 4 9-2" fill="#ffb8d1" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>,
      );
    case 12: // Giáp điện
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="24,18 29,24 24,30 19,24" fill="#46e5ff" stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 13: // Đồng phục
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M17 11l7 9 7-9Z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 20l-2.5 8 2.5 3 2.5-3Z" fill="#e53e56" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </>,
      );
    case 14: // Ghi lê mở (Luffy)
      return frame(
        <>
          <rect x="16" y="12" width="16" height="26" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <path d="M21 20l6 7m0-7-6 7" stroke="#b0583c" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 11h7v27h-7Zm15 0h7v27h-7Z" fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="17" cy="21" r="1.4" fill="#ffd24c" />
          <circle cx="17" cy="27" r="1.4" fill="#ffd24c" />
        </>,
      );
    case 15: // Đai kiếm sĩ (Zoro)
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="14" y="27" width="20" height="10" rx="2" fill="#5da657" stroke={INK} strokeWidth="2" />
          <path d="M15 32h18" stroke="#3c7338" strokeWidth="1.6" />
        </>,
      );
    case 16: // Vest hai hàng (Sanji)
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 11l4 10 4-10Z" fill="#70a3e8" stroke={INK} strokeWidth="1.6" />
          <path d="M24 14v8" stroke={INK} strokeWidth="2.2" />
          <circle cx="20.5" cy="25" r="1.4" fill="#c7d5e8" />
          <circle cx="27.5" cy="25" r="1.4" fill="#c7d5e8" />
          <circle cx="20.5" cy="31" r="1.4" fill="#c7d5e8" />
          <circle cx="27.5" cy="31" r="1.4" fill="#c7d5e8" />
        </>,
      );
    case 17: // Khoác cổ lông (Naruto)
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M15 11h18l-2 7H17Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 18v20" stroke="#222a3d" strokeWidth="2.2" />
        </>,
      );
    case 18: // Áo cổ cao (Sasuke)
      return frame(
        <>
          <path d={TEE_PATH} fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M17 7h14v7H17Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>,
      );
    default: // 19: Áo xẻ tà (Sakura)
      return frame(
        <>
          <path d="M16 11h16l2 27h-7l-3-7-3 7h-7Z" fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16 11h16v4H16Z" fill="#fff" stroke={INK} strokeWidth="1.8" />
        </>,
      );
  }
}

const PANTS_PATH = "M13 10h22l2 28h-9l-4-14-4 14h-9Z";
const SHORTS_PATH = "M13 10h22l2 17h-10l-3-7-3 7h-10Z";

/** Flat 2D trouser & footwear cut icons (matches CUTS indices 0..9). */
export function CutIcon({ index, colors }: { index: number; colors: Palette }) {
  const { pants, skin, shirt } = colors;
  switch (index) {
    case 0: // Quần dài
      return frame(<path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />);
    case 1: // Bốt cao
      return frame(
        <>
          <path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="11" y="25" width="9" height="13" rx="2" fill="#493246" stroke={INK} strokeWidth="2" />
          <rect x="28" y="25" width="9" height="13" rx="2" fill="#493246" stroke={INK} strokeWidth="2" />
          <path d="M11 28h9M28 28h9" stroke="#ffcb54" strokeWidth="2.4" />
        </>,
      );
    case 2: // Quần đùi
      return frame(
        <>
          <rect x="13" y="24" width="7" height="14" rx="2" fill="#fff8e8" stroke={INK} strokeWidth="2" />
          <rect x="28" y="24" width="7" height="14" rx="2" fill="#fff8e8" stroke={INK} strokeWidth="2" />
          <path d="M13 31h7M28 31h7" stroke={shirt} strokeWidth="2.2" />
          <path d={SHORTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 3: // Quần võ
      return frame(
        <>
          <path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12 27h8M12 31h8M28 27h8M28 31h8" stroke="#fff8e8" strokeWidth="2.4" strokeLinecap="round" />
        </>,
      );
    case 4: // Giáp gối
      return frame(
        <>
          <path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="12" y="23" width="8" height="10" rx="3" fill={shirt} stroke={INK} strokeWidth="2" />
          <rect x="28" y="23" width="8" height="10" rx="3" fill={shirt} stroke={INK} strokeWidth="2" />
        </>,
      );
    case 5: // Lửng gấu lật (Luffy)
      return frame(
        <>
          <rect x="13" y="26" width="7" height="12" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <rect x="28" y="26" width="7" height="12" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <path d={SHORTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="10.5" y="24" width="10.5" height="4.5" rx="2" fill="#fff8e8" stroke={INK} strokeWidth="1.8" />
          <rect x="27" y="24" width="10.5" height="4.5" rx="2" fill="#fff8e8" stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 6: // Quần tây
      return frame(
        <>
          <path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="10" y="34" width="10" height="5" rx="2" fill="#131624" stroke={INK} strokeWidth="1.8" />
          <rect x="28" y="34" width="10" height="5" rx="2" fill="#131624" stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 7: // Quần ninja
      return frame(
        <>
          <path d={PANTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="28" y="19" width="8" height="5" fill="#fff8e8" stroke={INK} strokeWidth="1.5" />
          <rect x="35" y="17" width="4" height="8" rx="1.5" fill="#1b3050" stroke={INK} strokeWidth="1.5" />
        </>,
      );
    case 8: // Quần lửng ninja
      return frame(
        <>
          <rect x="13" y="26" width="7" height="12" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <rect x="28" y="26" width="7" height="12" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <path d={SHORTS_PATH} fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="35" y="17" width="4" height="8" rx="1.5" fill="#1b3050" stroke={INK} strokeWidth="1.5" />
        </>,
      );
    default: // 9: Quần ôm
      return frame(
        <>
          <rect x="13" y="24" width="7" height="14" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <rect x="28" y="24" width="7" height="14" rx="2" fill={skin} stroke={INK} strokeWidth="2" />
          <path d="M14 10h20l1 15h-9l-2-5-2 5h-9Z" fill={pants} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="13" y="34" width="7" height="4" rx="1.5" fill="#1b3050" />
          <rect x="28" y="34" width="7" height="4" rx="1.5" fill="#1b3050" />
        </>,
      );
  }
}
