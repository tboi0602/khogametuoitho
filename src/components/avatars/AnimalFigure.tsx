import { AnimalAvatar } from "./AnimalAvatar";
import { animalFor } from "./animals";

const INK = "#35285e";
const line = { stroke: INK, strokeWidth: 3 } as const;

/** The same friend as the avatar, standing on its own two feet. */
export function AnimalPet({ name, size, wave, className }: { name: string; size: number; wave?: boolean; className?: string }) {
  const { fur, muzzle } = animalFor(name);
  return (
    <svg className={className} width={size} height={size * 1.42} viewBox="0 -8 100 142" aria-hidden="true">
      <ellipse cx="50" cy="128" rx="32" ry="5" fill="#3d5a99" fillOpacity=".18" />
      <ellipse cx="35" cy="122" rx="12" ry="8" fill={fur} {...line} />
      <ellipse cx="65" cy="122" rx="12" ry="8" fill={fur} {...line} />
      <path d="M28 82 Q20 124 50 124 Q80 124 72 82 Z" fill={fur} {...line} />
      <ellipse cx="50" cy="104" rx="14" ry="13" fill={muzzle} />
      <ellipse cx="25" cy="98" rx="8" ry="14" fill={fur} {...line} transform="rotate(28 25 98)" />
      {wave
        ? <ellipse cx="85" cy="78" rx="8" ry="15" fill={fur} {...line} transform="rotate(38 85 78)" />
        : <ellipse cx="75" cy="98" rx="8" ry="14" fill={fur} {...line} transform="rotate(-28 75 98)" />}
      <g transform="translate(0 -6)"><AnimalAvatar name={name} size={100} /></g>
    </svg>
  );
}

/** A head with two paws, to lean over the top edge of a panel. */
export function AnimalPeek({ name, size, className }: { name: string; size: number; className?: string }) {
  const { fur } = animalFor(name);
  return (
    <svg className={className} width={size} height={size * 1.08} viewBox="0 0 100 108" aria-hidden="true">
      <AnimalAvatar name={name} size={100} />
      <ellipse cx="24" cy="95" rx="11" ry="10" fill={fur} {...line} />
      <ellipse cx="76" cy="95" rx="11" ry="10" fill={fur} {...line} />
      <path d="M20 98v5M28 98v5M72 98v5M80 98v5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
