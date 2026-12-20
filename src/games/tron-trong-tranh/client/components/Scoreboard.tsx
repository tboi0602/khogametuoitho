import s from "./match-hud.module.css";

type Row = { id: string; name: string; points: number; caught: boolean };
type Props = {
  rows: Row[];
  me: string;
  /** Seekers do not see live scores until the reveal. */
  hidden: boolean;
  /** Ids watchable with the number keys, in key order. */
  watchable: string[];
  watching?: string;
};

/** Right-hand board: every hider's score, caught players greyed out. */
export default function Scoreboard({ rows, me, hidden, watchable, watching }: Props) {
  if (!rows.length) return null;
  return (
    <aside className={s.board} aria-label="Điểm người trốn">
      <ol>
        {[...rows]
          .sort((a, b) => b.points - a.points)
          .map((r) => {
            const key = watchable.indexOf(r.id);
            return (
              <li key={r.id} data-out={r.caught} data-me={r.id === me} data-watching={r.id === watching}>
                {key >= 0 && <kbd>{key + 1}</kbd>}
                <span>{r.name}</span>
                <b>{hidden ? "–" : r.points}</b>
              </li>
            );
          })}
      </ol>
    </aside>
  );
}
