import { TrophyIcon } from "@phosphor-icons/react/dist/ssr/Trophy";
import type { PlayerView } from "../../logic/protocol";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import styles from "../table.module.css";

const clockwise = {
  2: ["bottom", "top"],
  3: ["bottom", "left", "right"],
  4: ["bottom", "left", "top", "right"],
} as const;

export function TableSeats({ view }: { view: PlayerView }) {
  const { players, turn } = view.match;
  const viewer = players.findIndex(({ id }) => id === view.you);
  const positions = clockwise[players.length as keyof typeof clockwise];
  if (viewer < 0 || !positions) return null;

  return positions.map((position, offset) => {
    const seat = players[(viewer + offset) % players.length];
    const own = offset === 0;
    const won = seat.place === 1;
    const status = [
      seat.place ? won ? "" : `Hạng ${seat.place}` : seat.passed ? "Bỏ lượt" : "",
      !seat.connected && !seat.place ? "Mất kết nối" : "",
      seat.chop ? `${seat.chop > 0 ? "+" : ""}${seat.chop} điểm chặt` : "",
    ].filter(Boolean);

    return <div key={seat.id} className={styles.tableSeat} data-position={position}>
      <div className={`member ${styles.seatLabel}`} data-active={!won && seat.id === turn} data-winner={won}>
        <span className="avatar" aria-hidden="true">{won ? <TrophyIcon size={19} weight="fill" /> : <AnimalAvatar name={seat.name} size={30} />}</span>
        <div className={styles.seatIdentity}>
          <strong title={seat.name}>{own ? "Bạn" : seat.name}</strong>
          {won ? <span className={styles.winnerTitle}>Về nhất</span>
            : !own && <span className={styles.remaining}>{seat.count} lá</span>}
        </div>
      </div>
      {!own && seat.count > 0 && (
        <span className={styles.cardStack} aria-hidden="true">
          {Array.from({ length: seat.count }, (_, index) => <span key={index} className={styles.cardBack} />)}
        </span>
      )}
      {status.length > 0 && <small className={styles.seatStatus}>{status.join(" · ")}</small>}
    </div>;
  });
}
