import type { TankMazeView } from "../../logic/types";
import { WEAPONS } from "../../logic/weapons";

export function RoundNotice({ view }: { view: TankMazeView }) {
  const name = (id: string) => view.tanks.find((tank) => tank.playerId === id)?.name ?? "Người chơi";
  return <div className="round-overlay" role="status"><div>
    <strong>{view.roundWinnerId ? `${name(view.roundWinnerId)} +1 điểm` : "Hòa vòng"}</strong>
    {(view.eliminations ?? []).map((hit) => <p key={hit.victimId}>{name(hit.victimId)} {hit.sourceId === hit.victimId ? "tự trúng" : `bị ${name(hit.sourceId)} hạ bằng`} {hit.weapon ? WEAPONS[hit.weapon].name : "đạn thường"}</p>)}
    <small>Chuẩn bị vòng tiếp theo…</small>
  </div></div>;
}
