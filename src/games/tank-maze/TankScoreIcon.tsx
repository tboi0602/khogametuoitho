import { useId } from "react";

export function TankScoreIcon({ color }: { color: string }) {
  const id = useId();
  return <svg width="72" height="44" viewBox="0 0 72 44" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor="#242424" /></linearGradient></defs>
    <g stroke="#202020" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="8" y="25" width="50" height="14" rx="7" fill="#222" />
      {[16, 26, 36, 46].map((x) => <circle key={x} cx={x} cy="32" r="4" fill={color} />)}
      <path d="M7 23 18 17 55 17 64 25 56 30 10 28Z" fill={color} />
      <path d="M18 17 55 17 64 25 21 25Z" fill={`url(#${id})`} />
      <path d="M25 17 29 7 45 7 49 18Z" fill={color} />
      <path d="M38 9 65 3 68 9 41 15Z" fill={color} />
      <path d="M65 3 69 3 71 9 68 9Z" fill="#292929" />
      <path d="M12 24 18 20M24 10 30 8" stroke="#fff" strokeOpacity=".55" />
    </g>
  </svg>;
}
