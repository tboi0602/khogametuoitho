import { PersonSimple } from "@phosphor-icons/react";
import s from "./match-hud.module.css";

type Props = {
  /** Hiders in seat order; `caught` turns their figure grey. */
  hiders: { id: string; caught: boolean }[];
  seekers: string[];
  seconds: number | null;
};

function clock(seconds: number) {
  const t = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** Top bar: hider figures, the countdown, seeker figures. Nothing else. */
export default function MatchBar({ hiders, seekers, seconds }: Props) {
  return (
    <div className={s.bar} role="status" aria-label="Thời gian và số người">
      {hiders.length > 0 && (
        <span className={s.team} aria-label={`${hiders.filter((h) => !h.caught).length} người đang trốn`}>
          {hiders.map((h) => (
            <PersonSimple key={h.id} weight="fill" data-out={h.caught} className={s.hider} />
          ))}
        </span>
      )}
      {seconds !== null && (
        <b className={s.clock} data-urgent={seconds <= 10}>
          {clock(seconds)}
        </b>
      )}
      {seekers.length > 0 && (
        <span className={s.team} aria-label={`${seekers.length} thợ săn`}>
          {seekers.map((id) => (
            <PersonSimple key={id} weight="fill" className={s.seeker} />
          ))}
        </span>
      )}
    </div>
  );
}
