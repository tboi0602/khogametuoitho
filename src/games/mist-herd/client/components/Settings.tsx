import RoomRulesEditor from "@/components/RoomRulesEditor";
import { schema } from "../../logic/maps";
import { mapSizes, mapWidth, settings, sizes, timers, type Config } from "../../logic/settings";
import styles from "./settings.module.css";

export default function Settings({
  value,
  onChange,
  readOnly,
  online,
  occupied = 0,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  readOnly?: boolean;
  online: boolean;
  occupied?: number;
}) {
  const config = settings(value);
  const active = online
    ? Math.max(2, occupied || config.capacity)
    : config.practice;
  const update = (patch: Partial<Config>) =>
    onChange(settings({ ...config, ...patch }));
  function number(
    label: string,
    n: number,
    min: number,
    max: number,
    save: (v: number) => void,
  ) {
    return (
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        step={1}
        key={n}
        defaultValue={n}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const next =
            e.target.value === ""
              ? n
              : Math.max(
                  min,
                  Math.min(max, Math.round(Number(e.target.value))),
                );
          e.target.value = String(next);
          if (next !== n) save(next);
        }}
      />
    );
  }
  return (
    <>
      <RoomRulesEditor
        schema={schema}
        value={config}
        onChange={(v) => update({ map: settings(v).map })}
        readOnly={readOnly}
      />
      <details className={styles.settings}>
        <summary>
          Cài đặt trận đấu{" "}
          <span>
            {config.mapSize}×{config.mapSize} · {config.rows[active - 2].npc} NPC · {config.timers.day} giây săn
          </span>
        </summary>
        <fieldset disabled={readOnly}>
          <label>
            Kích thước bản đồ
            <select
              value={config.mapSize}
              onChange={(e) => update({ mapSize: mapWidth(Number(e.target.value)) })}
            >
              {mapSizes.map(({ width, label }) => (
                <option key={width} value={width}>{label} · {width}×{width}</option>
              ))}
            </select>
          </label>
          <p>Thu hẹp vùng chơi để dễ tìm nhau khi phòng ít người.</p>
          <label>
            {online ? "Số người tối đa" : "Số người mô phỏng"}
            <select
              value={online ? config.capacity : config.practice}
              onChange={(e) =>
                update(
                  online
                    ? { capacity: +e.target.value }
                    : { practice: +e.target.value },
                )
              }
            >
              {sizes.map((n) => (
                <option key={n} disabled={online && n < occupied} value={n}>
                  {n} người
                </option>
              ))}
            </select>
          </label>
          <p>
            {online
              ? "Áp dụng dòng tương ứng với số người thực tế khi bắt đầu."
              : "Máy đảm nhận các vai còn lại trong phòng mô phỏng."}{" "}
            Hươu giả = tổng người trừ thợ săn.
          </p>
          <table>
            <thead>
              <tr>
                <th>Người</th>
                <th>Thợ săn</th>
                <th>Hươu giả</th>
                <th>Hươu NPC</th>
              </tr>
            </thead>
            <tbody>
              {sizes.map((n, i) => {
                const row = config.rows[i];
                function change(patch: Partial<typeof row>) {
                  update({
                    rows: config.rows.map((r, j) =>
                      i === j ? { ...r, ...patch } : r,
                    ),
                  });
                }
                return (
                  <tr key={n} data-active={active === n}>
                    <td>{n}</td>
                    <td>
                      {number(
                        "Thợ săn khi có " + n + " người",
                        row.hunters,
                        1,
                        n - 1,
                        (hunters) => change({ hunters }),
                      )}
                    </td>
                    <td>{n - row.hunters}</td>
                    <td>
                      {number(
                        "NPC khi có " + n + " người",
                        row.npc,
                        0,
                        100,
                        (npc) => change({ npc }),
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <h3>Tương tác bản đồ</h3>
          <div className={styles.toggles}>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={config.barricade}
                onChange={(e) => update({ barricade: e.target.checked })}
              />
              <span>
                Chốt cửa nhà gỗ ban đêm
                <small>Thợ săn chốt cửa 1 lần/ván; Quỷ phải vồ 3 lần mới phá vỡ.</small>
              </span>
            </label>
          </div>
          <h3>Thời gian · giây</h3>
          <div className={styles.times}>
            {timers.map(([key, label, , min, max]) => (
              <label key={key}>
                {label}
                {number(label, config.timers[key], min, max, (v) =>
                  update({ timers: { ...config.timers, [key]: v } }),
                )}
              </label>
            ))}
          </div>
          {!readOnly && (
            <button
              type="button"
              className="text-button"
              onClick={() => update({ ...settings(null), map: config.map })}
            >
              Khôi phục mặc định
            </button>
          )}
        </fieldset>
      </details>
    </>
  );
}
