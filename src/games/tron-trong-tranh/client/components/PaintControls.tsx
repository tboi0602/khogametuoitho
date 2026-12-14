import { hex } from "../../logic/paint/skin";
import { poses } from "../../logic/doll";
import type { Status } from "../controls/input";
import s from "../game.module.css";
export default function PaintControls({
  ui,
  pose,
  command,
}: {
  ui: Status;
  pose: number;
  command: (key: string, n: number) => void;
}) {
  const color = "#" + hex(ui.color);
  return (
    <>
      <label>
        Tư thế · Giữ R
        <select
          value={pose}
          onChange={(e) => {
            command("stance", +e.target.value);
            e.target.blur();
          }}
        >
          {poses.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div>
        <input
          type="color"
          aria-label="Chọn màu"
          value={color}
          onChange={(e) =>
            command("color", parseInt(e.target.value.slice(1), 16))
          }
        />
        <input
          type="text"
          aria-label="Mã HEX"
          key={color}
          defaultValue={color}
          maxLength={7}
          spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const a = e.target.value.trim().replace(/^#/, "");
            if (/^[a-f0-9]{6}$/i.test(a)) command("color", parseInt(a, 16));
            else e.target.value = color;
          }}
        />
      </div>
      {["R", "G", "B"].map((ch, i) => {
        const k = (2 - i) * 8;
        const value = (ui.color >> k) & 255;
        return (
          <label className={s.channel} key={ch}>
            {ch}
            <input
              type="range"
              min={0}
              max={255}
              value={value}
              style={{ accentColor: ["#ff7664", "#68d893", "#7ec8ff"][i] }}
              onChange={(e) =>
                command(
                  "color",
                  (ui.color & ~(255 << k)) | (+e.target.value << k),
                )
              }
            />
            {value}
          </label>
        );
      })}
      {!!ui.recent.length && (
        <div className={s.palette}>
          {ui.recent.map((n) => (
            <button
              key={n}
              style={{ background: "#" + hex(n) }}
              aria-label={"#" + hex(n)}
              aria-pressed={ui.color === n}
              onClick={() => command("color", n)}
            />
          ))}
        </div>
      )}
      <label className={s.channel}>
        Cọ
        <input
          type="range"
          min={1}
          max={80}
          data-brush-size=""
          value={ui.size}
          onChange={(e) => command("size", +e.target.value)}
        />
        {ui.size}
      </label>
      {ui.full && <small>Đã đầy nét vẽ · Z để hoàn tác</small>}
    </>
  );
}
