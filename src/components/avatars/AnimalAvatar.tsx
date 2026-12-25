import { SEAT_COLORS } from "@/core/room/room";
import { animalFor, type Animal } from "./animals";

const INK = "#35285e";
const BLUSH = "#ff6f9c";
const outline = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/**
 * A sticker-style animal face picked by the first letter of a name. With a seat
 * it sits in a circle of that seat's colour; without one it is just the head.
 */
export function AnimalAvatar({ name, seat, size = 36 }: { name: string; seat?: number; size?: number }) {
  const look = animalFor(name);
  const ring = seat === undefined ? null : SEAT_COLORS[seat % SEAT_COLORS.length] ?? "#526073";
  const face = (
    <>
      <Behind look={look} />
      <ellipse cx="50" cy="58" rx="40" ry="35" fill={look.fur} {...outline} />
      <ellipse cx="33" cy="36" rx="9" ry="5" fill="#fff" fillOpacity=".55" transform="rotate(-25 33 36)" />
      <Markings look={look} />
      <Eyes look={look} />
      <Pair><ellipse cx="21" cy="70" rx="7" ry="4.5" fill={BLUSH} fillOpacity=".5" /></Pair>
      <Mouth look={look} />
      <Front look={look} />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flex: "none", display: "block" }}>
      <title>{look.label}</title>
      {ring ? (
        <>
          <circle cx="50" cy="50" r="47" fill="#fff" />
          <circle cx="50" cy="50" r="47" fill={ring} fillOpacity=".22" stroke={ring} strokeWidth="5" />
          <g transform="translate(9 8) scale(.82)">{face}</g>
        </>
      ) : face}
    </svg>
  );
}

/** Both halves of a pair: the right one is the left one mirrored. */
function Pair({ children }: { children: React.ReactNode }) {
  return <><g>{children}</g><g transform="matrix(-1 0 0 1 100 0)">{children}</g></>;
}

/** Big glossy eyes, set low and wide. */
function Eyes({ look }: { look: Animal }) {
  const frog = look.feature === "frog";
  const x = frog ? 30 : 33;
  const y = frog ? 32 : 57;
  const white = frog || look.marks.includes("eyePatches") || look.marks.includes("faceMask");
  return (
    <>
      {[x, 100 - x].map((cx) => (
        <g key={cx}>
          {white && <ellipse cx={cx} cy={y} rx="8" ry="9" fill="#fff" />}
          <ellipse cx={cx} cy={y + (white ? 0.5 : 0)} rx="5.6" ry="7" fill={INK} />
          <circle cx={cx + 2} cy={y - 2.6} r="2.4" fill="#fff" />
          <circle cx={cx - 1.8} cy={y + 2.8} r="1.1" fill="#fff" />
        </g>
      ))}
    </>
  );
}

/** Everything the head overlaps: mane, spikes, horns and ears. */
function Behind({ look }: { look: Animal }) {
  const { fur, inner, accent, ears, marks } = look;
  return (
    <>
      {marks.includes("mane") && [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => (
        <circle key={angle} cx="50" cy="25" r="10" fill={accent} {...outline} transform={`rotate(${angle} 50 58)`} />
      ))}
      {marks.includes("spikes") && (
        <path d="M14 72 L4 60 L14 53 L6 40 L20 38 L18 22 L33 27 L38 12 L50 25 L62 12 L67 27 L82 22 L80 38 L94 40 L86 53 L96 60 L86 72 Z" fill={accent} {...outline} />
      )}
      {marks.includes("horns") && <Pair><path d="M30 28 Q20 22 24 8 Q30 18 40 22 Z" fill="#ffd98a" {...outline} /></Pair>}
      {marks.includes("antlers") && <Pair><path d="M33 30 Q28 18 28 8 M29 17 Q22 17 19 11" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" /></Pair>}
      {marks.includes("antennae") && <Pair><path d="M36 28 Q32 14 22 11" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" /><circle cx="22" cy="11" r="5.5" fill={accent} /></Pair>}
      {ears === "round" && (
        <Pair>
          <circle cx="23" cy="28" r="13" fill={marks.includes("eyePatches") ? accent : fur} {...outline} />
          {!marks.includes("eyePatches") && <circle cx="23" cy="28" r="6" fill={inner} />}
        </Pair>
      )}
      {ears === "point" && <Pair><path d="M14 44 Q11 14 22 12 Q34 16 44 30 Z" fill={fur} {...outline} /><path d="M20 34 Q19 21 24 20 Q31 23 36 29 Z" fill={inner} /></Pair>}
      {ears === "tall" && (
        <Pair><g transform="rotate(-12 34 24)"><ellipse cx="34" cy="23" rx="9" ry="22" fill={fur} {...outline} /><ellipse cx="34" cy="24" rx="4" ry="15" fill={inner} /></g></Pair>
      )}
      {ears === "side" && <Pair><circle cx="13" cy="54" r="12.5" fill={fur} {...outline} /><circle cx="12" cy="54" r="7" fill={inner} /></Pair>}
      {ears === "leaf" && <Pair><g transform="rotate(24 14 44)"><ellipse cx="14" cy="44" rx="13" ry="8" fill={fur} {...outline} /><ellipse cx="14" cy="44" rx="7" ry="4" fill={inner} /></g></Pair>}
      {look.feature === "frog" && <Pair><circle cx="30" cy="30" r="14" fill={fur} {...outline} /></Pair>}
    </>
  );
}

/** Flat patterns on the face, under the eyes. */
function Markings({ look }: { look: Animal }) {
  const { inner, accent, muzzle, marks, feature } = look;
  return (
    <>
      {marks.includes("faceMask") && <path d="M12 62 Q30 58 50 72 Q70 58 88 62 Q80 91 50 92 Q20 91 12 62 Z" fill={feature === "beak" ? inner : muzzle} />}
      {marks.includes("patch") && <path d="M60 24 Q84 30 87 52 Q74 62 64 50 Q54 36 60 24 Z" fill={accent} />}
      {marks.includes("eyePatches") && <Pair><ellipse cx="33" cy="57" rx="11" ry="13" fill={accent} transform="rotate(30 33 57)" /></Pair>}
      {marks.includes("stripes") && (
        <g stroke={accent} strokeWidth="4" strokeLinecap="round">
          <path d="M50 25 L50 37 M40 27 L43 36 M60 27 L57 36" />
          <Pair><path d="M13 55 L22 57" /></Pair>
        </g>
      )}
      {marks.includes("spots") && (
        <g fill={accent}>
          <circle cx="43" cy="32" r="3" /><circle cx="55" cy="29" r="2.4" /><circle cx="52" cy="39" r="2" />
          <Pair><circle cx="17" cy="56" r="2.4" /></Pair>
        </g>
      )}
    </>
  );
}

function Mouth({ look }: { look: Animal }) {
  const { muzzle, inner, accent, fur, feature, ears } = look;
  const smile = <path d="M43 73 Q46.5 78 50 73 Q53.5 78 57 73" fill="none" {...outline} strokeWidth="2.6" />;
  if (feature === "beak") {
    const beak = muzzle === inner ? "#ff9f45" : muzzle;
    return <><path d="M41 68 Q50 61 59 68 Q55 78 50 79 Q45 78 41 68 Z" fill={beak} {...outline} /><path d="M42 69 L58 69" fill="none" {...outline} strokeWidth="2" /></>;
  }
  if (feature === "frog") return <path d="M36 66 Q50 80 64 66" fill="none" {...outline} />;
  if (feature === "snout") {
    return (
      <>
        <ellipse cx="50" cy="71" rx="12" ry="8.5" fill={inner} {...outline} />
        <ellipse cx="46" cy="71" rx="2" ry="3" fill={INK} /><ellipse cx="54" cy="71" rx="2" ry="3" fill={INK} />
        <path d="M45 84 Q50 87 55 84" fill="none" {...outline} strokeWidth="2.4" />
      </>
    );
  }
  if (feature === "trunk") {
    return (
      <g fill="none" strokeLinecap="round">
        <path d="M50 66 Q48 87 60 87 Q68 87 66 79" stroke={INK} strokeWidth="14" />
        <path d="M50 66 Q48 87 60 87 Q68 87 66 79" stroke={fur} strokeWidth="9" />
      </g>
    );
  }
  // Cows and the like wear their muzzle large.
  if (ears === "leaf" && look.marks.includes("patch")) {
    return (
      <>
        <ellipse cx="50" cy="77" rx="17" ry="11" fill={muzzle} {...outline} />
        <ellipse cx="43" cy="75" rx="2.4" ry="3" fill={INK} /><ellipse cx="57" cy="75" rx="2.4" ry="3" fill={INK} />
        <path d="M45 82 Q50 85 55 82" fill="none" {...outline} strokeWidth="2.4" />
      </>
    );
  }
  return (
    <>
      {feature === "tusks" && <Pair><path d="M40 76 L42 93 L47 77 Z" fill="#fffaf0" {...outline} strokeWidth="2" /></Pair>}
      <ellipse cx="50" cy="73" rx="13" ry="9.5" fill={muzzle} />
      <path d="M46 67.5 Q50 65.5 54 67.5 Q53 71.5 50 72 Q47 71.5 46 67.5 Z" fill={ears === "tall" ? accent : INK} {...outline} strokeWidth="2" />
      {smile}
    </>
  );
}

/** Things that sit on top of the face. */
function Front({ look }: { look: Animal }) {
  const { fur, inner, accent, ears, marks, label } = look;
  return (
    <>
      {ears === "floppy" && <Pair><ellipse cx="13" cy="56" rx="8" ry="18" fill={fur} {...outline} transform="rotate(30 13 56)" /></Pair>}
      {marks.includes("whiskers") && <Pair><path d="M14 66 L3 63 M15 73 L4 75" fill="none" {...outline} strokeWidth="2" /></Pair>}
      {marks.includes("beard") && <path d="M43 90 L50 99 L57 90 Z" fill={accent} {...outline} strokeWidth="2" />}
      {marks.includes("tuft") && <path d="M42 24 Q40 10 50 17 Q56 6 58 23" fill={fur === "#ffe066" ? fur : accent} {...outline} />}
      {marks.includes("crest") && <path d="M40 25 L43 8 L50 19 L58 8 L60 25 Z" fill={label === "Rồng" ? accent : fur} {...outline} />}
      {marks.includes("unicorn") && <><path d="M42 26 L50 3 L58 26 Z" fill="#ffd35c" {...outline} /><path d="M46 17 L54 15 M44 23 L56 20" stroke={inner} strokeWidth="2.4" /></>}
    </>
  );
}
