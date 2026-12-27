import s from "./solo.module.css";

export function PlayerHealth({ hp, maxHp }: { hp: number; maxHp: number }) {
  return (
    <div
      className={s.playerHealth}
      role="meter"
      aria-label="Máu của bạn"
      aria-valuemin={0}
      aria-valuenow={hp}
      aria-valuemax={maxHp}
      data-low={hp <= maxHp * 0.3}
    >
      <i style={{ transform: `scaleX(${hp / maxHp})` }} />
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 28C12 25 2 18 2 10C2 2 12 1 16 7C20 1 30 2 30 10C30 18 20 25 16 28Z" fill="#ff5267" stroke="#14283a" strokeWidth="2.8" />
        <path d="M7 11Q7 8 10 8" fill="none" stroke="#ffe0d9" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <strong>{hp} / {maxHp}</strong>
    </div>
  );
}
