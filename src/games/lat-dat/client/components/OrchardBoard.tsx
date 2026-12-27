import { WifiSlash } from "@phosphor-icons/react";
import type { Hud } from "./SoloHud";
import s from "./fighters.module.css";

type Props = Pick<Hud, "scores" | "avatars"> & {
  garden: NonNullable<Hud["garden"]>;
  self: string;
};

function JailBars({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label={name + " đang bị nhốt"} className={s.jail}>
      <path d="M6 0v32M16 0v32M26 0v32M0 6h32M0 26h32" stroke="#162535" strokeWidth="3.8" />
      <path d="M5.6 0v32M15.6 0v32M25.6 0v32M0 5.6h32M0 25.6h32" stroke="#bccdd6" strokeWidth="1.5" />
      <path d="M17 22v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#302315" strokeWidth="3.5" />
      <path d="M17 22v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#ffdf80" strokeWidth="1.7" />
      <rect x="14.5" y="20" width="11" height="8.5" rx="2" fill="#ffbd36" stroke="#432d14" strokeWidth="1.3" />
      <path d="M20 23v2.5" stroke="#432d14" strokeLinecap="round" strokeWidth="2.2" />
    </svg>
  );
}

export function OrchardGoal({ garden }: Pick<Props, "garden">) {
  return (
    <>
      <strong className={s.mangoGoal} role="status" aria-label={`Điểm chung ${garden.score} trên ${garden.goal}`}>
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <g stroke="#172f3c" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
            <path d="M25 12Q24 6 30 3" fill="none" />
            <path d="M25 10Q19 0 7 5Q11 16 25 10Z" fill="#85da60" />
            <path d="M25 10C39 10 40 27 26 34C17 39 5 37 4 30C3 24 10 25 13 18Q17 10 25 10Z" fill="#ffca32" />
          </g>
          <path d="M33 18C35 29 17 40 7 31Q26 32 33 18" fill="#ff922a" />
          <path d="M17 21Q19 16 23 16" stroke="#fff8b4" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </svg>
        {garden.score}<span>/{garden.goal}</span>
      </strong>
      {garden.canRescue && <kbd className={s.rescueKey} aria-label="Nhấn E để cứu bạn">E</kbd>}
    </>
  );
}

export function OrchardBoard({ garden, scores, avatars, self }: Props) {
  const members = [...scores].sort((a, b) => Number(b.id === self) - Number(a.id === self));
  return (
    <aside data-fighter-board className={`${s.board} ${s.teams}`} aria-label="Hai phe Trộm Xoài">
      {(["Trộm", "Hàng xóm"] as const).map((name, index) => {
        const thieves = index === 0;
        const team = members.filter((p) => garden.neighbors.includes(p.id) !== thieves);
        return (
          <section key={name} aria-label={name} data-team={thieves ? "thieves" : "neighbors"}>
            <header>{name}</header>
            <ul>
              {team.map((p) => (
                <li key={p.id} data-self={p.id === self} data-out={p.out && !p.caught}>
                  <span className={s.avatar} style={{ backgroundImage: `url("${avatars.get(p.id)}")` }}>
                    {p.caught ? <JailBars name={p.name} /> : p.respawn > 0 ? (
                      <b aria-label={`Hồi sinh sau ${p.respawn} giây`}>{p.respawn}</b>
                    ) : null}
                  </span>
                  <span className={s.line}>
                    {p.away && <WifiSlash weight="bold" aria-label="Mất kết nối" />}
                    <strong title={p.name}>{p.name}</strong>
                    {p.caught && p.respawn > 0 && <b aria-label={`Ra sau ${p.respawn} giây`}>{p.respawn}s</b>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </aside>
  );
}
