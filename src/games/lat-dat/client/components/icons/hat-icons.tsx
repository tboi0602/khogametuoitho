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

/** Flat 2D hat & headwear icons (matches HATS indices 0..19). */
export function HatIcon({ index, colors }: { index: number; colors: Palette }) {
  const { shirt } = colors;
  switch (index) {
    case 0: // Không
      return frame(
        <>
          <circle cx="24" cy="24" r="13" stroke={INK} strokeWidth="2.3" strokeDasharray="4 3" opacity="0.55" />
          <path d="M15 33 33 15" stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
        </>,
      );
    case 1: // Mũ len
      return frame(
        <>
          <circle cx="24" cy="11" r="4" fill="#fff6e0" stroke={INK} strokeWidth="2.2" />
          <path d="M11 30c0-9 5.5-15 13-15s13 6 13 15Z" fill={shirt} stroke={INK} strokeWidth="2.2" />
          <rect x="9" y="29" width="30" height="7" rx="3.5" fill="#fff6e0" stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 2: // Nón lá
      return frame(
        <>
          <path d="M6 31 24 12l18 19c-6 3-30 3-36 0Z" fill="#f3d48c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M14 25c6 2 14 2 20 0M24 12v20" stroke="#c79b47" strokeWidth="1.6" />
        </>,
      );
    case 3: // Vương miện
      return frame(
        <>
          <path d="M10 34 8 17l9 7 7-10 7 10 9-7-2 17Z" fill="#ffd24c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="24" cy="27" r="2.3" fill="#ff5a79" />
          <circle cx="16" cy="28" r="1.8" fill="#46b6ff" />
          <circle cx="32" cy="28" r="1.8" fill="#46b6ff" />
        </>,
      );
    case 4: // Mũ tai bèo
      return frame(
        <>
          <path d="M14 27l2-11h16l2 11Z" fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M6 33c3-5 10-7 18-7s15 2 18 7c-7 2-29 2-36 0Z" fill={shirt} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 5: // Tai gấu
      return frame(
        <>
          <circle cx="14" cy="22" r="7.5" fill="#9c633f" stroke={INK} strokeWidth="2.2" />
          <circle cx="34" cy="22" r="7.5" fill="#9c633f" stroke={INK} strokeWidth="2.2" />
          <circle cx="14" cy="22" r="3.8" fill="#f3c5a2" />
          <circle cx="34" cy="22" r="3.8" fill="#f3c5a2" />
          <path d="M14 31c5-3 15-3 20 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 6: // Tai mèo
      return frame(
        <>
          <path d="M9 32 12 13l11 11Z" fill="#454e68" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M39 32 36 13 25 24Z" fill="#454e68" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12.5 28 14 18l6 6Z" fill="#ff9eb8" />
          <path d="M35.5 28 34 18l-6 6Z" fill="#ff9eb8" />
        </>,
      );
    case 7: // Mầm cây
      return frame(
        <>
          <path d="M24 37V22" stroke="#4da857" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 23c-1-7-7-10-13-9 0 6 4 10 13 9Z" fill="#7be074" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 21c2-7 8-10 13-8-1 6-5 10-13 8Z" fill="#5cc95c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 8: // Nón thuyền trưởng
      return frame(
        <>
          <path d="M8 21 24 13l16 8-3 8H11Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="11" y="26" width="26" height="5" fill="#203b66" stroke={INK} strokeWidth="2" />
          <path d="M12 31h24c-2 4-7 6-12 6s-10-2-12-6Z" fill="#172847" stroke={INK} strokeWidth="2" />
          <circle cx="24" cy="21" r="2.8" fill="#ffd24c" stroke={INK} strokeWidth="1.5" />
        </>,
      );
    case 9: // Kính lặn
      return frame(
        <>
          <rect x="8" y="17" width="32" height="16" rx="7" fill="#ff9f4a" stroke={INK} strokeWidth="2.2" />
          <rect x="12" y="20" width="10" height="10" rx="3.5" fill="#9ae4ff" stroke={INK} strokeWidth="1.8" />
          <rect x="26" y="20" width="10" height="10" rx="3.5" fill="#9ae4ff" stroke={INK} strokeWidth="1.8" />
        </>,
      );
    case 10: // Mũ đầu bếp
      return frame(
        <>
          <path d="M13 28c-4-1-6-5-5-9 1-4 5-6 9-5 2-4 12-4 14 0 4-1 8 1 9 5 1 4-1 8-5 9Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="13" y="28" width="22" height="9" rx="2" fill="#f3f7fc" stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 11: // Khăn trăng
      return frame(
        <>
          <path d="M10 27c0-9 6-14 14-14s14 5 14 14v5H10Z" fill="#5e4b9b" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M26 17a5.5 5.5 0 1 0 0 10 4.2 4.2 0 1 1 0-10Z" fill="#ffe175" />
        </>,
      );
    case 12: // Tai cáo
      return frame(
        <>
          <path d="M8 33 13 11l10 14Z" fill="#ff8438" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M40 33 35 11 25 25Z" fill="#ff8438" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12.5 29 14.5 18l5 7Z" fill="#fff3dc" />
          <path d="M35.5 29 33.5 18l-5 7Z" fill="#fff3dc" />
        </>,
      );
    case 13: // Hoa sen
      return frame(
        <>
          <path d="M24 12c4 5 5 12 0 19-5-7-4-14 0-19Z" fill="#ff9cc0" stroke={INK} strokeWidth="2" />
          <path d="M14 18c6 1 10 6 10 13-7-1-11-6-10-13Z" fill="#ffb8d1" stroke={INK} strokeWidth="2" />
          <path d="M34 18c-6 1-10 6-10 13 7-1 11-6 10-13Z" fill="#ffb8d1" stroke={INK} strokeWidth="2" />
          <path d="M10 31c6-2 22-2 28 0-4 4-24 4-28 0Z" fill="#68c987" stroke={INK} strokeWidth="2" />
        </>,
      );
    case 14: // Tai thỏ máy
      return frame(
        <>
          <rect x="13" y="9" width="7" height="22" rx="3.5" fill="#c5d7ee" stroke={INK} strokeWidth="2.2" />
          <rect x="28" y="9" width="7" height="22" rx="3.5" fill="#c5d7ee" stroke={INK} strokeWidth="2.2" />
          <rect x="15.5" y="14" width="2" height="12" rx="1" fill="#40d6ff" />
          <rect x="30.5" y="14" width="2" height="12" rx="1" fill="#40d6ff" />
          <path d="M12 31h24" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </>,
      );
    case 15: // Bê rê sao
      return frame(
        <>
          <path d="M9 28c0-9 8-14 17-14 8 0 14 4 14 11 0 5-7 7-16 7-8 0-15-1-15-4Z" fill="#ef5b7a" stroke={INK} strokeWidth="2.2" />
          <path d="M24 11v3" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M29 19l1.3 2.7 3 .4-2.2 2 .5 3-2.6-1.4-2.6 1.4.5-3-2.2-2 3-.4Z" fill="#ffe169" />
        </>,
      );
    case 16: // Mũ rơm (Luffy)
      return frame(
        <>
          <path d="M14 26c0-8 4.5-12 10-12s10 4 10 12Z" fill="#f7d560" stroke={INK} strokeWidth="2.2" />
          <rect x="13.5" y="22.5" width="21" height="4" fill="#d92b36" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="24" cy="29" rx="18" ry="5" fill="#f7d560" stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 17: // Khuyên vàng (Zoro)
      return frame(
        <>
          <path d="M13 18c0-4 3-7 7-7" stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
          <rect x="15" y="17" width="4" height="14" rx="2" fill="#ffd24c" stroke={INK} strokeWidth="2" />
          <rect x="22" y="19" width="4" height="14" rx="2" fill="#ffd24c" stroke={INK} strokeWidth="2" />
          <rect x="29" y="17" width="4" height="14" rx="2" fill="#ffd24c" stroke={INK} strokeWidth="2" />
        </>,
      );
    case 18: // Băng Làng Lá (Naruto/Sasuke)
      return frame(
        <>
          <rect x="6" y="19" width="36" height="10" rx="4" fill="#263c6b" stroke={INK} strokeWidth="2.2" />
          <rect x="15" y="18" width="18" height="12" rx="2.5" fill="#d6e2ee" stroke={INK} strokeWidth="2" />
          <path d="M24 24a2.2 2.2 0 1 1 2.2-2.2c0 2.5-3.5 3.6-5.2 2.5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        </>,
      );
    default: // 19: Băng cài tóc (Sakura)
      return frame(
        <>
          <path d="M10 31c0-10 6-17 14-17s14 7 14 17" stroke="#d9384a" strokeWidth="6" strokeLinecap="round" />
          <path d="M10 31c0-10 6-17 14-17s14 7 14 17" stroke={INK} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
        </>,
      );
  }
}
