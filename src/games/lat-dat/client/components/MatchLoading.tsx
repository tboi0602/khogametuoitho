import { arenas, type SoloConfig } from "../../logic/mode";
import s from "../game.module.css";
import menu from "./menu.module.css";

type Props = { map: SoloConfig["map"]; error?: string; onExit: () => void };

// Reuse the same screen for the lazy bundle and the first rendered frame.
export function MatchLoading({ map, error, onExit }: Props) {
  return (
    <div className={s.shell}>
      <div className={menu.overlay}>
        <div className={menu.main}>
          <p className={menu.kicker}>Lật Đật · SOLO</p>
          <h2 className={menu.title}>{arenas.find((arena) => arena.id === map)?.name}</h2>
          <p role={error ? "alert" : "status"}>{error || "Đang tải nhân vật và đấu trường…"}</p>
          <button type="button" className={menu.option} onClick={onExit}>
            Rời phòng
          </button>
        </div>
      </div>
    </div>
  );
}
