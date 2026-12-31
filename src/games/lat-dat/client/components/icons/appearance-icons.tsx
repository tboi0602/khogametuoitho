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

/** Flat 2D hairstyle icons (matches HAIR_STYLES indices 0..20). */
export function HairIcon({ index, colors }: { index: number; colors: Palette }) {
  const { skin, hair } = colors;
  const head = <circle cx="24" cy="27" r="12" fill={skin} stroke={INK} strokeWidth="2.2" />;
  switch (index) {
    case 0: // Trọc
      return frame(
        <>
          {head}
          <path d="M19 20a6 6 0 0 1 5-3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
        </>,
      );
    case 1: // Layer Hàn — soft rounded Korean layered crop
      return frame(
        <>
          {head}
          <path d="M11 26c0-9 5.5-15 13-15s13 6 13 15c-2.5-3-5.5-4.5-9-4.5-2 2.2-5 2.5-7 0-4 0-7.5 1.5-10 4.5Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 2: // Búi cao
      return frame(
        <>
          <circle cx="24" cy="10" r="5.5" fill={hair} stroke={INK} strokeWidth="2.2" />
          {head}
          <path d="M12 25c0-7 5-12 12-12s12 5 12 12c-4-2.5-8-3.5-12-3.5S16 22.5 12 25Z" fill={hair} stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 3: // Xoăn bồng — plush cloud curls
      return frame(
        <>
          <path d="M10 27a6.5 6.5 0 0 1 2.5-10.5A7.5 7.5 0 0 1 24 10a7.5 7.5 0 0 1 11.5 6.5A6.5 6.5 0 0 1 38 27Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M13 24c2.5-3.8 6-5 11-5s8.5 1.2 11 5c-3-1.2-6.5-1.6-11-1.6S16 22.8 13 24Z" fill={hair} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>,
      );
    case 4: // Mái 7/3 — sleek comma-bang side part
      return frame(
        <>
          {head}
          <path d="M11 26c0-9 5.5-15 13-15s13 5.5 13 14.5c-3-3-6.5-4.5-10-4.5 1.5 3.5-1 6-4.5 6.5 0-3-1.5-5-4.5-5.5-2.8 1-5.2 2.2-7 4Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 5: // Hai chùm — neat crown + smooth twin pigtails
      return frame(
        <>
          <path d="M12 25c-4.5 2-5.5 10-2.5 15 3.2-1 5-4 5-8.5Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M36 25c4.5 2 5.5 10 2.5 15-3.2-1-5-4-5-8.5Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {head}
          <path d="M12 24c0-7 5-12 12-12s12 5 12 12c-4-3-8-4-12-4s-8 1-12 4Z" fill={hair} stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 6: // Vuốt pompadour — bold lifted pompadour wave sweeping up & right
      return frame(
        <>
          {head}
          <path d="M12 24c-.5-7 2-15 11-17 7-1.5 14 2 14 10 0 2.5-.4 5-1 7-3.5-3.5-7.5-4.8-12-4.8S15.5 20.5 12 24Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M16 14c4-3.5 10-3.5 15 0" stroke={INK} strokeWidth="1.9" strokeLinecap="round" opacity="0.55" />
        </>,
      );
    case 7: // Búi đôi — high symmetrical space buns
      return frame(
        <>
          <circle cx="12" cy="14" r="5" fill={hair} stroke={INK} strokeWidth="2.2" />
          <circle cx="36" cy="14" r="5" fill={hair} stroke={INK} strokeWidth="2.2" />
          {head}
          <path d="M12 25c0-7 5-12 12-12s12 5 12 12c-4-2.5-8-3.5-12-3.5S16 22.5 12 25Z" fill={hair} stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 8: // Wolf-cut — layered shag with soft flared ends
      return frame(
        <>
          <path d="M12 24c-2 5-4 10-3 14 4 0 6-1 8-2h14c2 1 4 2 8 2 1-4-1-9-3-14Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M11 25c.5-9 5.5-14 13-14s12.5 5 13 14c-3.5-3-7-4-10.5-3.5-1.5 2-3.5 2-5 0C18 21 14.5 22 11 25Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 9: // Mái rủ (Luffy) — rounded tousled soft bangs
      return frame(
        <>
          {head}
          <path d="M11 26c.5-9 5.5-14.5 13-14.5S36.5 17 37 26c-3-3.5-5.5-4.5-8-3.5-1.5 2.5-3.5 2.5-5 .5-1.5 2-3.5 2-5-.5-2.5-1-5 0-8 3.5Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 10: // Cắt gọn (Zoro) — clean sculpted short crop with lifted wavy top
      return frame(
        <>
          {head}
          <path d="M12 24c0-7.5 4.5-13.5 10-14 2.5-1.5 6-1 8 1 4 2 6 6.5 6 13-3.5-3-7.5-4-12-4s-8.5 1-12 4Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 15c3-2 8-2 12 0" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
        </>,
      );
    case 11: // Mái bồng (Sanji) — silky swept asymmetrical wave
      return frame(
        <>
          {head}
          <path d="M12 25c0-8.5 5-14 13-14 7 0 11 5 11 13.5-2.5-3-5.5-4.5-9.5-4.5.5 5-2 9.5-7 11.5 0-3.5-1.2-5.8-3.5-6.5-1.6 0-2.8 0-4 0Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 12: // Sóng nhẹ (Naruto) — full fluffy rounded wave crop
      return frame(
        <>
          {head}
          <path d="M11 25c0-8.5 5-15 13-15s13 6.5 13 15c-3.5-3-6.5-4.2-9.5-3.6-1.8 2.2-5.2 2.2-7 0-3-.6-6 .6-9.5 3.6Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 14c3-2 9-2 12 0" stroke={INK} strokeWidth="1.7" strokeLinecap="round" opacity="0.45" />
        </>,
      );
    case 13: // Rẽ ngôi (Sasuke) — middle part + swept-back collar silhouette
      return frame(
        <>
          <path d="M10 31c-2-4-2-9 0-13l14-6 14 6c2 4 2 9 0 13-4 2-9 3-14 3s-10-1-14-3Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 27c1-7 5-12 12-12s11 5 12 12c-3-4-7-7-12-8-5 1-9 4-12 8Z" fill={hair} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        </>,
      );
    case 14: // Bob cụp (Sakura) — smooth inward-curved chin bob
      return frame(
        <>
          <path d="M10 35c0-14 4-23 14-23s14 9 14 23c-2 2-5 3-7 2V24H17v13c-2 1-5 0-7-2Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 24c3-5 7-8 12-8s9 3 12 8c-3-2-7-3-12-3s-9 1-12 3Z" fill={hair} stroke={INK} strokeWidth="2" />
        </>,
      );
    case 15: // Đuôi ngựa — Facebook Avatar high flowing S-curve ponytail
      return frame(
        <>
          <path d="M31 14c7-1 11 5 10 14-.5 5-3 9-6 11-2-3-2-8-1-13 .5-4-1-7-4-8Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 25c0-7.5 5-13 12-13s12 5.5 12 13c-4-2.8-8-3.8-12-3.8S16 22.2 12 25Z" fill={hair} stroke={INK} strokeWidth="2.2" />
        </>,
      );
    case 16: // Mái bay — Facebook Avatar 5/5 symmetrical curtain bangs
      return frame(
        <>
          <path d="M10 34c0-13 5-22 14-22s14 9 14 22c-3 1-5 0-6-2V23H16v9c-1 2-3 3-6 2Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M11 28c0-9 5-15 13-15s13 6 13 15c-2.5-5.5-6.5-9-13-10.5C17.5 19 13.5 22.5 11 28Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
    case 17: // Tóc dài mượt — Facebook Avatar sleek long straight hair
      return frame(
        <>
          <path d="M10 41V24c0-9 6-14 14-14s14 5 14 14v17c-2.5 1.5-5 1.5-6.5.5V24h-15v17.5c-1.5 1-4 1-6.5-.5Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 24c2.5-6 6.5-9.5 12-9.5s9.5 3.5 12 9.5c-3.5-2.5-7.5-3.5-12-3.5S15.5 21.5 12 24Z" fill={hair} stroke={INK} strokeWidth="2" />
        </>,
      );
    case 18: // Sóng nước — Facebook Avatar long wavy beach hair
      return frame(
        <>
          <path d="M9 40c-1-4 1-6 0-10-1-4 0-18 15-18s16 14 15 18c-1 4 1 6 0 10-2.5 2-5.5 2-7 .5V24H16v16.5c-1.5 1.5-4.5 1.5-7-.5Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 24c2.5-6 6.5-9 12-9s9.5 3 12 9c-3.5-2.5-7.5-3.5-12-3.5S15.5 21.5 12 24Z" fill={hair} stroke={INK} strokeWidth="2" />
        </>,
      );
    case 19: // Vuốt ngược — Facebook Avatar sleek executive slick-back crest
      return frame(
        <>
          {head}
          <path d="M12 23c0-7 4-15 12-15s12 8 12 15c-3.5-4-7.5-5.5-12-5.5S15.5 19 12 23Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M19 11.5c2.5-1.2 7.5-1.2 10 0M16.5 15c4-1.5 11-1.5 15 0" stroke={INK} strokeWidth="1.7" strokeLinecap="round" opacity="0.55" />
        </>,
      );
    default: // 20: Bob mái bằng — Facebook Avatar blunt bob with straight bangs
      return frame(
        <>
          <path d="M10 36V24c0-8.5 5.5-13.5 14-13.5S38 15.5 38 24v12h-7V23H17v13h-7Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {head}
          <path d="M12 22.5c0-6.5 5-11 12-11s12 4.5 12 11H12Z" fill={hair} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </>,
      );
  }
}

/** Flat 2D facial expression icons (matches FACES indices 0..11). */
export function FaceIcon({ index, colors }: { index: number; colors: Palette }) {
  const base = <circle cx="24" cy="24" r="16" fill={colors.skin} stroke={INK} strokeWidth="2.2" />;
  switch (index) {
    case 0: // Vui
      return frame(
        <>
          {base}
          <circle cx="18.5" cy="21" r="2.2" fill={INK} />
          <circle cx="29.5" cy="21" r="2.2" fill={INK} />
          <path d="M18 28.5c2 3 10 3 12 0" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
        </>,
      );
    case 1: // Tròn mắt
      return frame(
        <>
          {base}
          <circle cx="18" cy="21" r="3.4" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="30" cy="21" r="3.4" fill="#fff" stroke={INK} strokeWidth="2" />
          <circle cx="18" cy="21" r="1.4" fill={INK} />
          <circle cx="30" cy="21" r="1.4" fill={INK} />
          <circle cx="24" cy="30" r="2.5" fill={INK} />
        </>,
      );
    case 2: // Tinh nghịch
      return frame(
        <>
          {base}
          <path d="M15 17l5 2M33 16l-5 3" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <circle cx="18.5" cy="22" r="2.1" fill={INK} />
          <circle cx="29.5" cy="22" r="2.1" fill={INK} />
          <path d="M18 30c4 1.5 9 0 12-3" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
        </>,
      );
    case 3: // Ngái ngủ
      return frame(
        <>
          {base}
          <path d="M15 22h6M27 22h6" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 30h6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 4: // Mắt to
      return frame(
        <>
          {base}
          <circle cx="18" cy="21.5" r="3.6" fill={INK} />
          <circle cx="30" cy="21.5" r="3.6" fill={INK} />
          <circle cx="19.2" cy="20.2" r="1.3" fill="#fff" />
          <circle cx="31.2" cy="20.2" r="1.3" fill="#fff" />
          <path d="M20 30c2 2 6 2 8 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 5: // Cười tươi
      return frame(
        <>
          {base}
          <path d="M15 21.5c1.5-2.5 4.5-2.5 6 0M27 21.5c1.5-2.5 4.5-2.5 6 0" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M17 27.5h14a7 7 0 0 1-14 0Z" fill="#ff7d91" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>,
      );
    case 6: // Cười hải tặc (Luffy)
      return frame(
        <>
          {base}
          <circle cx="18" cy="20" r="2.2" fill={INK} />
          <circle cx="30" cy="20" r="2.2" fill={INK} />
          <path d="M14.5 24.5h5" stroke="#a64b35" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 27.5h16a8 8 0 0 1-16 0Z" fill="#fff" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        </>,
      );
    case 7: // Kiếm sĩ (Zoro)
      return frame(
        <>
          {base}
          <path d="M15 17.5l6 2.5M33 17.5l-6 2.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18.5" cy="22" r="2" fill={INK} />
          <path d="M27.5 22h5M30 16v11" stroke="#a64b35" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M19 30.5c3-1 7-1 10 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 8: // Mày xoắn (Sanji)
      return frame(
        <>
          {base}
          <path d="M15 18c2-2 5-1 5 1 0 1.5-1.5 2-2.5 1" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M27 18c2-2 5-1 5 1 0 1.5-1.5 2-2.5 1" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <circle cx="18.5" cy="23" r="1.9" fill={INK} />
          <circle cx="29.5" cy="23" r="1.9" fill={INK} />
          <path d="M20 30c3 1.5 6 1 9-1" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        </>,
      );
    case 9: // Má mèo (Naruto)
      return frame(
        <>
          {base}
          <circle cx="18.5" cy="20" r="2.2" fill="#2f85e0" stroke={INK} strokeWidth="1.2" />
          <circle cx="29.5" cy="20" r="2.2" fill="#2f85e0" stroke={INK} strokeWidth="1.2" />
          <path d="M11 24.5h4M11.5 27.5h3.5M33 24.5h4M33 27.5h3.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M18 28.5c2 3 10 3 12 0" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 10: // Lạnh lùng (Sasuke)
      return frame(
        <>
          {base}
          <path d="M15 19.5h6v3h-5Z" fill={INK} />
          <path d="M33 19.5h-6v3h5Z" fill={INK} />
          <path d="M20 30h8" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        </>,
      );
    case 13:
    case 14:
      return frame(<>
        {base}
        <circle cx="18" cy="21" r="2.6" fill={INK}/>
        <circle cx="30" cy="21" r="2.6" fill={INK}/>
        {index === 13 ? <>
          <path d="M18 24L15 30M30 24L33 30M24 32V36" stroke="#ae3337" strokeWidth="2.6"/>
          <path d="M20 30H28" stroke={INK} strokeWidth="2"/>
        </> : <>
          <rect x="15" y="26" width="18" height="7" rx="3" fill="white" stroke={INK} strokeWidth="1.8"/>
          <path d="M15 29.5H33" stroke={INK} strokeWidth="1.4"/>
        </>}
      </>);
    case 15: // Long lánh
      return frame(
        <>
          {base}
          <circle cx="18" cy="21" r="3.6" fill="#6f442a" stroke={INK} strokeWidth="1.5" />
          <circle cx="30" cy="21" r="3.6" fill="#6f442a" stroke={INK} strokeWidth="1.5" />
          <path d="M18 18.2v5.6M15.2 21h5.6M30 18.2v5.6M27.2 21h5.6" stroke="#fff7c2" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19 28.5h10a5 5 0 0 1-10 0Z" fill="#ff8e9e" stroke={INK} strokeWidth="1.7" />
        </>,
      );
    case 16: // Mèo con
      return frame(
        <>
          {base}
          <circle cx="18" cy="21" r="3.1" fill={INK} />
          <circle cx="30" cy="21" r="3.1" fill={INK} />
          <circle cx="19" cy="20" r="1.1" fill="#fff" />
          <circle cx="31" cy="20" r="1.1" fill="#fff" />
          <circle cx="13.5" cy="26" r="2.6" fill="#ff94a8" opacity="0.7" />
          <circle cx="34.5" cy="26" r="2.6" fill="#ff94a8" opacity="0.7" />
          <path d="M18.5 29c1.5 2.5 4 2.5 5.5 0 1.5 2.5 4 2.5 5.5 0" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        </>,
      );
    case 17: // Ngầu lòi
      return frame(
        <>
          {base}
          <path d="M14 17l7 2.5M34 17l-7 2.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14.5 21.5h7v2.4a3.5 3.5 0 0 1-7 0Z" fill={INK} />
          <path d="M26.5 21.5h7v2.4a3.5 3.5 0 0 1-7 0Z" fill={INK} />
          <path d="M19.5 30.5c3.5.5 7-.5 9.5-2.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    case 18: // Dịu dàng
      return frame(
        <>
          {base}
          <circle cx="18" cy="21.5" r="3.3" fill="#8f5526" stroke={INK} strokeWidth="1.5" />
          <circle cx="30" cy="21.5" r="3.3" fill="#8f5526" stroke={INK} strokeWidth="1.5" />
          <path d="M14 19.5l2 1M34 19.5l-2 1" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="19" cy="20.4" r="1.2" fill="#fff" />
          <circle cx="31" cy="20.4" r="1.2" fill="#fff" />
          <path d="M20 29.5c2 2 6 2 8 0" stroke="#c96574" strokeWidth="2.2" strokeLinecap="round" />
        </>,
      );
    default:
      return frame(
        <>
          {base}
          <circle cx="18" cy="21" r="3" fill={index === 12 ? "#55b8ee" : "#46c289"} stroke={INK} strokeWidth="1.8" />
          <circle cx="30" cy="21" r="3" fill={index === 12 ? "#55b8ee" : "#46c289"} stroke={INK} strokeWidth="1.8" />
          <circle cx="19" cy="20" r="1" fill="#fff" />
          <circle cx="31" cy="20" r="1" fill="#fff" />
          <path d="M19.5 29.5c2 2 7 2 9 0" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        </>,
      );
  }
}

/** Flat 2D nose icons. */
export function NoseIcon({ index, colors }: { index: number; colors: Palette }) {
  const { skin } = colors;
  const face = <circle cx="24" cy="24" r="15" fill={skin} stroke={INK} strokeWidth="2" opacity="0.55" />;
  if (index === 4) {
    return frame(
      <>
        {face}
        <circle cx="24" cy="25" r="2.2" fill="#b96d58" />
      </>,
    );
  }
  if (index === 3) return frame(<>{face}<rect x="21" y="21" width="22" height="7" rx="3.5" fill={skin} stroke={INK} strokeWidth="2"/></>);
  if (index === 0) {
    return frame(
      <>
        {face}
        <circle cx="24" cy="25" r="3.4" fill={skin} stroke={INK} strokeWidth="2.2" />
      </>,
    );
  }
  if (index === 1) {
    return frame(
      <>
        {face}
        <path d="M24 14l4 14h-8l4-14Z" fill={skin} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      </>,
    );
  }
  return frame(
    <>
      {face}
      <ellipse cx="24" cy="26" rx="7" ry="4.5" fill={skin} stroke={INK} strokeWidth="2.4" />
    </>,
  );
}
