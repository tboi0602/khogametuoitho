"use client";
import { useEffect, useRef, useState } from "react";
import { forestAudio } from "../audio/forest-audio";
import samples from "../audio/engine/samples.json";
import { spatial } from "../audio/engine/spatial";
import type { Cue, Sample } from "../audio/cues/cue";
import { inside } from "../../logic/forest";
import styles from "./lab.module.css";

const groups = {
  "Bước chân": {
    grass: "Cỏ",
    soil: "Đất",
    snow: "Tuyết",
    floor: "Sàn gỗ",
    bridge: "Cầu gỗ",
    water: "Lội nước",
    land: "Tiếp đất",
  },
  Rừng: {
    wind: "Gió",
    stream: "Suối",
    leaves: "Lá khô",
    bird: "Chim",
    owl: "Cú",
    cricket: "Dế",
    drop: "Giọt nước",
    bee: "Ong",
    chime: "Đom đóm",
  },
  "Nhà gỗ": {
    open: "Mở cửa",
    close: "Đóng cửa",
    creak: "Bản lề",
    fire: "Lửa",
    twigs: "Củi nổ",
    hearth: "Bếp lửa",
  },
  "Thợ săn": {
    draw: "Kéo cung",
    look: "Ống nhòm",
    release: "Thả dây",
    flight: "Tên bay",
    wood: "Ghim gỗ",
    rock: "Chạm đá",
    miss: "Trượt",
    hit: "Hươu rừng",
    decoy: "Hươu giả",
  },
  "Đàn hươu": {
    eat: "Nhai",
    call: "Gọi đàn",
    dash: "Xì hơi",
    roar: "Gầm",
    strike: "Vồ",
    heartbeat: "Nhịp tim",
  },
  "Chuyển cảnh": {
    tick: "Đếm ngược",
    night: "Đêm xuống",
    morph: "Biến hình",
    blend: "Trở về",
    sanity: "Tỉnh táo",
    win: "Chiến thắng",
    lose: "Thất bại",
  },
} as const;
type Category = keyof typeof groups;
const labels = Object.assign({}, ...Object.values(groups));
export default function SoundLab() {
  const audio = useRef<ReturnType<typeof forestAudio>>(undefined);
  const [category, group] = useState<Category>("Bước chân");
  const [kind, choose] = useState<Cue["kind"]>("grass");
  const [index, select] = useState(0),
    [angle, rotate] = useState(65),
    [meters, move] = useState(3);
  const [indoor, enter] = useState(false),
    [open, toggle] = useState(false),
    [status, report] = useState("Chọn âm để nghe thử");
  const request = useRef(0);
  const [repeat, loop] = useState(false);
  const sample =
    kind === "decoy"
      ? "hit"
      : kind === "miss"
        ? "soil"
        : Object.hasOwn(samples, kind)
          ? (kind as Sample)
          : undefined;
  const n = sample ? samples[sample] : 1;
  const ear = { x: 0, z: indoor ? 15 : 11, yaw: indoor ? 0 : Math.PI };
  const rad = ear.yaw + (angle * Math.PI) / 180,
    at = { x: meters * Math.sin(rad), z: ear.z - meters * Math.cos(rad) };
  const mix = spatial(ear, at, 25, open);
  useEffect(
    () => () => {
      request.current++;
      audio.current?.dispose();
    },
    [],
  );
  function start() {
    const a = (audio.current ??= forestAudio());
    if (!a) {
      report("Trình duyệt chưa hỗ trợ Web Audio");
      return;
    }
    a.start();
    a.levels({ music: 65, effects: 85, others: true });
    a.listen(ear, open);
    return a;
  }
  async function play() {
    const a = start();
    if (!a) return;
    a.clear();
    const id = ++request.current;
    if (sample) {
      report("Đang tải mẫu…");
      await a.wait(sample, index);
      if (id !== request.current) return;
    }
    const loaded = a.preview(
      {
        kind,
        at,
        group: "action",
        sample,
        key: "lab",
        range: 25,
        loop: repeat,
        speed: kind === "decoy" ? 0.74 : kind === "miss" ? 0.76 : 1,
      },
      index,
    );
    report(
      !loaded
        ? "Không tải được mẫu · đang dùng âm dự phòng"
        : labels[kind] +
            " · " +
            (sample ? "Mẫu " + (index + 1) : "Âm tổng hợp"),
    );
  }
  function stop() {
    request.current++;
    audio.current?.dispose();
    audio.current = undefined;
    report("Đã dừng");
  }
  return (
    <main className={styles.lab}>
      <header>
        <div>
          <small>HƯƠU GIỮA SƯƠNG</small>
          <h1>Phòng âm thanh</h1>
        </div>
        <a href="/games/mist-herd/audio/credits.txt">Nguồn âm ↗</a>
      </header>
      <div className={styles.grid}>
        <section>
          <nav>
            {(Object.keys(groups) as Category[]).map((k) => (
              <button
                key={k}
                aria-pressed={k === category}
                onClick={() => {
                  request.current++;
                  start()?.clear();
                  group(k);
                  choose(Object.keys(groups[k])[0] as Cue["kind"]);
                  select(0);
                }}
              >
                {k}
              </button>
            ))}
          </nav>
          <h2>{labels[kind]}</h2>
          <div>
            {Object.entries(groups[category]).map(([key, label]) => (
              <button
                key={key}
                aria-pressed={key === kind}
                onClick={() => {
                  request.current++;
                  start()?.clear();
                  choose(key as Cue["kind"]);
                  select(0);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {sample && (
            <div>
              Mẫu{" "}
              {Array.from({ length: n }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => {
                    request.current++;
                    start()?.clear();
                    select(i);
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
          <div>
            <button className={styles.play} onClick={play}>
              ▶ Nghe thử
            </button>
            <button onClick={stop}>Dừng</button>
            <button
              aria-pressed={repeat}
              onClick={() => {
                audio.current?.clear();
                request.current++;
                loop(!repeat);
              }}
            >
              Lặp
            </button>
          </div>
          <p role="status">{status}</p>
          <h3>Nhạc nền</h3>
          {(["day", "hearth", "night", "end"] as const).map((v, i) => (
            <button key={v} onClick={() => start()?.scene(v)}>
              {["Ban ngày", "Trong nhà", "Ban đêm", "Kết ván"][i]}
            </button>
          ))}
        </section>
        <section>
          <h3>Vị trí nghe</h3>
          <button aria-pressed={!indoor} onClick={() => enter(false)}>
            Ngoài rừng
          </button>
          <button aria-pressed={indoor} onClick={() => enter(true)}>
            Trong nhà
          </button>
          <button aria-pressed={open} onClick={() => toggle(!open)}>
            {open ? "Cửa mở" : "Cửa đóng"}
          </button>
          <div className={styles.field}>
            <span>▲</span>
            <i
              style={{
                left:
                  50 + Math.sin((angle * Math.PI) / 180) * meters * 1.9 + "%",
                top:
                  50 - Math.cos((angle * Math.PI) / 180) * meters * 1.9 + "%",
              }}
            />
          </div>
          <label>
            Góc nguồn âm · {angle}°
            <input
              type="range"
              value={angle}
              min="-180"
              max="180"
              onChange={(e) => rotate(e.target.valueAsNumber)}
            />
          </label>
          <label>
            Khoảng cách · {meters} m
            <input
              type="range"
              value={meters}
              min="0"
              max="24"
              onChange={(e) => move(e.target.valueAsNumber)}
            />
          </label>
          <p>
            Nguồn {inside(at) ? "trong nhà" : "ngoài trời"} ·{" "}
            {Math.round(mix.gain * 100)}% · {Math.round(mix.hz)} Hz
          </p>
          <small>Nhấn Nghe thử để áp dụng vị trí. Bán kính thử 25 m.</small>
        </section>
      </div>
    </main>
  );
}
