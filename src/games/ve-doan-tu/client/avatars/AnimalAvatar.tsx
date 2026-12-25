import { SEAT_COLORS } from "@/core/room/room";
import { animalFor, type Animal } from "./animals";

const INK = "#17233b";

/** A round animal face for a player, ringed in the colour of their seat. */
export function AnimalAvatar({ name, seat, size = 36 }: { name: string; seat: number; size?: number }) {
  const look = animalFor(name);
  const ring = SEAT_COLORS[seat % SEAT_COLORS.length] ?? "#526073";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flex: "none", display: "block" }}>
      <title>{look.label}</title>
      <circle cx="32" cy="32" r="30.5" fill="#fff" />
      <circle cx="32" cy="32" r="30.5" fill={ring} fillOpacity=".22" stroke={ring} strokeWidth="3" />
      <Behind look={look} />
      <circle cx="32" cy="37" r="20" fill={look.fur} stroke={INK} strokeOpacity=".3" strokeWidth="1.2" />
      {/* A lit top and a shaded chin make the head read as round. */}
      <path d="M14 43 Q32 62 50 43 Q46 57 32 57 Q18 57 14 43 Z" fill="#000" fillOpacity=".12" />
      <ellipse cx="24" cy="24" rx="8" ry="4.5" fill="#fff" fillOpacity=".4" transform="rotate(-28 24 24)" />
      <Markings look={look} />
      <Eyes />
      <circle cx="18" cy="43" r="3.2" fill="#ff6f8a" fillOpacity=".4" />
      <circle cx="46" cy="43" r="3.2" fill="#ff6f8a" fillOpacity=".4" />
      <Mouth look={look} />
      <Front look={look} />
    </svg>
  );
}

function Eyes() {
  return (
    <>
      {[24.5, 39.5].map((x) => (
        <g key={x}>
          <circle cx={x} cy="35" r="4.4" fill="#fff" />
          <circle cx={x} cy="35.4" r="3.1" fill={INK} />
          <circle cx={x + 1.1} cy="34.2" r="1.1" fill="#fff" />
        </g>
      ))}
    </>
  );
}

/** Both halves of a pair: the right one is the left one mirrored. */
function Pair({ children }: { children: React.ReactNode }) {
  return <><g>{children}</g><g transform="matrix(-1 0 0 1 64 0)">{children}</g></>;
}

/** Everything the head overlaps: mane, spikes, horns and ears. */
function Behind({ look }: { look: Animal }) {
  const { fur, inner, accent, ears, marks } = look;
  return (
    <>
      {marks.includes("mane") && [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => (
        <circle key={angle} cx="32" cy="18" r="6.5" fill={accent} transform={`rotate(${angle} 32 37)`} />
      ))}
      {marks.includes("spikes") && (
        <path d="M9 45 L5 36 L12 33 L7 24 L16 23 L15 13 L24 16 L27 7 L33 15 L40 7 L42 17 L51 13 L49 23 L58 25 L52 33 L59 37 L55 45 Z" fill={accent} />
      )}
      {marks.includes("horns") && <Pair><path d="M19 23 Q11 17 14 8 Q19 16 26 19 Z" fill="#f4d9a0" stroke={accent} strokeWidth="1.2" /></Pair>}
      {marks.includes("antlers") && <Pair><path d="M24 20 L18 6 M20 11 L12 10 M22 15 L26 7" stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none" /></Pair>}
      {marks.includes("antennae") && <Pair><path d="M25 19 Q22 11 16 9" stroke={accent} strokeWidth="2.4" fill="none" /><circle cx="16" cy="9" r="3.4" fill={accent} /></Pair>}
      {ears === "round" && <Pair><circle cx="17" cy="21" r="8.5" fill={look.label === "Gấu trúc" ? accent : fur} /><circle cx="17" cy="21" r="4.5" fill={inner} /></Pair>}
      {ears === "point" && <Pair><path d="M13 33 L14.5 11 L31 20 Z" fill={fur} stroke={fur} strokeWidth="3" strokeLinejoin="round" /><path d="M16.5 28 L17 16.5 L26 22 Z" fill={inner} /></Pair>}
      {ears === "tall" && <Pair><g transform="rotate(-10 24 17)"><ellipse cx="24" cy="16" rx="6" ry="13" fill={fur} stroke={INK} strokeOpacity=".3" /><ellipse cx="24" cy="16" rx="3" ry="9" fill={inner} /></g></Pair>}
      {ears === "side" && <Pair><circle cx="13" cy="35" r="10.5" fill={fur} stroke={INK} strokeOpacity=".3" /><circle cx="13" cy="35" r="6.5" fill={inner} /></Pair>}
      {ears === "leaf" && <Pair><g transform="rotate(28 14 26)"><ellipse cx="14" cy="26" rx="10" ry="5.5" fill={fur} stroke={INK} strokeOpacity=".3" /><ellipse cx="14" cy="26" rx="6" ry="2.8" fill={inner} /></g></Pair>}
      {look.feature === "frog" && <Pair><circle cx="23" cy="21" r="8" fill={fur} stroke={INK} strokeOpacity=".3" /></Pair>}
    </>
  );
}

/** Flat patterns on the face, under the eyes. */
function Markings({ look }: { look: Animal }) {
  const { inner, accent, marks } = look;
  return (
    <>
      {marks.includes("faceMask") && <path d="M32 33 C28 25 16 28 17 39 C18 51 26 56 32 56 C38 56 46 51 47 39 C48 28 36 25 32 33 Z" fill={look.feature === "beak" ? inner : look.muzzle} />}
      {marks.includes("patch") && <path d="M37 19 Q50 22 51 35 Q44 42 37 35 Q32 26 37 19 Z" fill={accent} />}
      {marks.includes("eyePatches") && <Pair><ellipse cx="23.5" cy="36" rx="7" ry="8.5" fill={accent} transform="rotate(30 23.5 36)" /></Pair>}
      {marks.includes("stripes") && (
        <g stroke={accent} strokeWidth="2.8" strokeLinecap="round">
          <path d="M32 19 L32 27 M25 20 L27 26 M39 20 L37 26" />
          <Pair><path d="M13 36 L19 37 M14 46 L19 45" /></Pair>
        </g>
      )}
      {marks.includes("spots") && (
        <g fill={accent} fillOpacity=".75">
          <circle cx="27" cy="22" r="2.2" /><circle cx="37" cy="24" r="1.8" /><circle cx="33" cy="19" r="1.4" />
          <Pair><circle cx="15.5" cy="37" r="1.8" /><circle cx="19" cy="49" r="1.4" /></Pair>
        </g>
      )}
    </>
  );
}

function Mouth({ look }: { look: Animal }) {
  const { muzzle, inner, accent, fur, feature } = look;
  const smile = <path d="M27.5 48.5 Q29.8 51.5 32 48.5 Q34.2 51.5 36.5 48.5" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />;
  if (feature === "beak") {
    return <><path d="M25 42 Q32 38 39 42 L32 52 Z" fill={muzzle === inner ? "#f59b2c" : muzzle} stroke={INK} strokeOpacity=".35" /><path d="M26 43 L38 43" stroke={INK} strokeOpacity=".35" /></>;
  }
  if (feature === "frog") {
    return <><path d="M20 44 Q32 56 44 44" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" /><circle cx="29" cy="41" r="1.1" fill={INK} /><circle cx="35" cy="41" r="1.1" fill={INK} /></>;
  }
  if (feature === "snout") {
    return <><ellipse cx="32" cy="46" rx="9" ry="6.5" fill={inner} /><ellipse cx="29" cy="46" rx="1.7" ry="2.6" fill={accent} /><ellipse cx="35" cy="46" rx="1.7" ry="2.6" fill={accent} /></>;
  }
  if (feature === "trunk") {
    return (
      <g fill="none" strokeLinecap="round">
        <path d="M32 41 Q31 55 38 56 Q43 56 42 51" stroke={accent} strokeWidth="8.5" />
        <path d="M32 41 Q31 55 38 56 Q43 56 42 51" stroke={fur} strokeWidth="6" />
      </g>
    );
  }
  return (
    <>
      {feature === "tusks" && <Pair><path d="M26 49 L28 62 L31 50 Z" fill="#fffaf0" stroke={INK} strokeOpacity=".4" /></Pair>}
      <ellipse cx="32" cy="47" rx="9.5" ry="7" fill={muzzle} />
      <ellipse cx="32" cy="43.5" rx="3.4" ry="2.4" fill={INK} />
      {smile}
    </>
  );
}

/** Things that sit on top of the face. */
function Front({ look }: { look: Animal }) {
  const { fur, inner, accent, ears, marks } = look;
  return (
    <>
      {ears === "floppy" && <Pair><ellipse cx="12.5" cy="37" rx="5" ry="11" fill={fur} stroke={INK} strokeOpacity=".3" transform="rotate(32 12.5 37)" /></Pair>}
      {marks.includes("whiskers") && <Pair><path d="M22 46 L8 44 M22 49 L9 52" stroke={INK} strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" /></Pair>}
      {marks.includes("beard") && <path d="M28 54 L32 63 L36 54 Z" fill={accent} />}
      {marks.includes("tuft") && <path d="M26 20 Q24 11 30 14 Q31 6 36 13 Q42 11 38 20 Q32 16 26 20 Z" fill={accent} />}
      {marks.includes("crest") && <path d="M27 19 L29 8 L33 16 L38 9 L37 19 Z" fill={look.label === "Rồng" ? accent : fur} />}
      {marks.includes("unicorn") && <><path d="M28 20 L32 5 L36 20 Z" fill="#ffd35c" stroke={INK} strokeOpacity=".3" /><path d="M29.5 14 L34 12 M28.8 18 L35 16" stroke={inner} strokeWidth="1.6" /></>}
    </>
  );
}
