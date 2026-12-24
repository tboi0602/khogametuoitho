import { useSyncExternalStore } from "react";
import type { GameClientModule } from "@/core/game/client";
import { courses, course } from "../../logic/levels/courses";
import { progress, validProgress } from "../../logic/levels/progress";
import type { Settings } from "../../logic/rules";
import { readInterruption } from "../cloud-recovery";
import { latestSave } from "../progress-store";
import { Cloud, Mountains, Tree, Snowflake, MapTrifold } from "@phosphor-icons/react";
import s from "./customizer.module.css";

const subscribe = (update: () => void) => {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
};

export function freshCourse(value: unknown) {
  return { map: course((value as Settings | null)?.map).id };
}

export const CoursePicker: NonNullable<GameClientModule<unknown>["RulesEditor"]> = ({ value, online, onChange, readOnly }) => {
  const settings = value as Settings | null;
  const level = course(settings?.map, online);
  const saved = useSyncExternalStore(
    subscribe,
    () => latestSave(level)?.checkpoint ?? 0,
    () => 0,
  );
  const returnRun=useSyncExternalStore(subscribe,()=>level.route?readInterruption(level.revision)?.run??"": "",()=>"");
  const resume = settings?.resume;
  const active = online && validProgress(level, resume) ? resume.checkpoint : 0;
  return (
    <fieldset className={s.maps} disabled={readOnly}>
      <legend><MapTrifold weight="fill" /> Chọn màn</legend>
      <div>
        {courses
          .filter((m) => online || !m.coop)
          .map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m === level}
              onClick={() => onChange({ map: m.id })}
            >
              {m.id === "cloud" ? <Cloud /> : m.id === "practice" ? <Tree /> : m.id === "relay" ? <Mountains /> : <Snowflake />}{m.name}
            </button>
          ))}
      </div>
      <p>
        {level.coop
          ? "Co-op 2–4 người · Giữ đồng thời hai nút để khóa cầu."
          : level.stations.length
            ? "Kê thùng lên nút gần rồi qua ván tới nút xa."
            : "Né búa quét và cùng mở 4 cổng gió. Đảo tím giúp cả đội giữ nút xanh."}
      </p>
      {online && level.route && (readOnly ? <strong>{settings?.recoverRun?"Khôi phục cờ cá nhân":"Từ đầu màn"}</strong> : returnRun ? <button type="button" aria-pressed={!!settings?.recoverRun} onClick={()=>onChange(settings?.recoverRun?{map:level.id}:{map:level.id,recoverRun:returnRun})}>{settings?.recoverRun?"Đã chọn lượt bị ngắt · Chơi lại từ đầu":"Tiếp tục lượt bị ngắt"}</button>:null)}
      {online && !level.route &&
        (readOnly ? (
          <strong>{active ? "Tiếp tục từ cờ " + active : "Từ đầu màn"}</strong>
        ) : saved || active ? (
          <button
            type="button"
            aria-pressed={!!active}
            onClick={() => onChange(active ? { map: level.id } : { map: level.id, resume: progress(level, saved) })}
          >
            {active ? "Đã chọn cờ " + active + " · Chơi từ đầu" : "Tiếp tục từ cờ " + saved}
          </button>
        ) : null)}
    </fieldset>
  );
};
