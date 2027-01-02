"use client";
import type { HippoSkinId } from "../../../../logic/types";
import { hippoPalette } from "./palette";

export function HippoAvatar({
  skin,
  size = 38,
  blushing = false,
  straining = false,
}: {
  skin: HippoSkinId;
  size?: number;
  blushing?: boolean;
  straining?: boolean;
}) {
  const p = hippoPalette(skin);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0 }}>
      {/* Ears */}
      <circle cx="17" cy="18" r="8" fill={p.body} stroke={p.outline} strokeWidth="3" />
      <circle cx="17" cy="18" r="4" fill={p.earInner} />
      <circle cx="47" cy="18" r="8" fill={p.body} stroke={p.outline} strokeWidth="3" />
      <circle cx="47" cy="18" r="4" fill={p.earInner} />
      {/* Head */}
      <ellipse cx="32" cy="31" rx="22" ry="19" fill={p.body} stroke={p.outline} strokeWidth="3" />
      {/* Snout */}
      <ellipse cx="32" cy="41" rx="19" ry="13" fill={p.snout} stroke={p.outline} strokeWidth="3" />
      {/* Nostrils */}
      <ellipse cx="24" cy="39" rx="3.2" ry="2.2" fill={p.outline} />
      <ellipse cx="40" cy="39" rx="3.2" ry="2.2" fill={p.outline} />
      {/* Eyes */}
      {straining ? (
        <>
          <path d="M19 25 L26 28 L19 31" fill="none" stroke={p.outline} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M45 25 L38 28 L45 31" fill="none" stroke={p.outline} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="23" cy="27" r="4.2" fill="#ffffff" stroke={p.outline} strokeWidth="2.2" />
          <circle cx="24" cy="27" r="2" fill={p.outline} />
          <circle cx="41" cy="27" r="4.2" fill="#ffffff" stroke={p.outline} strokeWidth="2.2" />
          <circle cx="40" cy="27" r="2" fill={p.outline} />
        </>
      )}
      {/* Cheeks */}
      <ellipse cx="14" cy="35" rx="4.5" ry="2.8" fill="#ff5e84" opacity={blushing ? 0.85 : 0.35} />
      <ellipse cx="50" cy="35" rx="4.5" ry="2.8" fill="#ff5e84" opacity={blushing ? 0.85 : 0.35} />
      {/* Mouth */}
      {straining ? (
        <path d="M26 47 Q32 43 38 47" fill="none" stroke={p.outline} strokeWidth="2.6" strokeLinecap="round" />
      ) : (
        <path d="M24 46 Q32 51 40 46" fill="none" stroke={p.outline} strokeWidth="2.6" strokeLinecap="round" />
      )}
    </svg>
  );
}
