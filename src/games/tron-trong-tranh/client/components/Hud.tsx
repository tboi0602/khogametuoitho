import LobbyHud from "./LobbyHud";
import PoseWheel from "./PoseWheel";
import {
  HourglassMedium,
  SpeakerHigh,
  SpeakerSlash,
  ArrowCounterClockwise,
  PaintBucket,
  Eyedropper,
  PaintBrush,
  SignOut,
} from "@phosphor-icons/react";
import { poses } from "../../logic/doll";
import PaintControls from "./PaintControls";
import type { View } from "../../logic/rules";
import type { Player } from "@/core/game/contracts";
import type { Status } from "../controls/input";
import s from "../game.module.css";

type Props = {
  v: View;
  ui: Status;
  id: string;
  players: Player[];
  exit: () => void;
  openLounge: () => void;
  command: (k: string, n?: number) => void;
};
export default function Hud({ v, ui, id, players, exit, openLounge, command: c }: Props) {
  const name = (key: string) => players.find((p) => p.id === key)?.name ?? key;
  const me = v.dolls.find((d) => d.id === id),
    seeker = v.seeker === id;
  const { phase, solo } = v;
  const waiting = v.ready.includes(id);
  const d = v.dolls[ui.focus % v.dolls.length];
  const seconds = Math.ceil(v.time);
  const left = v.dolls.length - v.hits;
  const winner = solo
    ? left
      ? "Hết giờ!"
      : "Tìm thấy hết rồi!"
    : left
      ? "Phe trốn thắng!"
      : "Phe tìm thắng!";
  const label = {
    lobby: "Chọn vai",
    portal: "Cổng không gian",
    hide: me ? "Đi trốn" : "Chờ người trốn",
    sync: "Chốt màu",
    seek: seeker ? "Đi tìm" : me?.caught ? "Quan sát" : "Đang trốn",
    reveal: "Bật mí",
    end: "Kết quả",
  }[phase];
  const skip = (
    <button
      className={s.primary}
      disabled={waiting || (phase === "hide" && !!me && me.seq !== ui.seq)}
      onClick={() => c("ready")}
    >
      {waiting
        ? "Đã sẵn sàng"
        : phase === "reveal"
          ? "Bỏ qua"
          : me
            ? "Trốn xong"
            : "Sẵn sàng"}{" "}
      {!solo &&
        v.ready.length +
          "/" +
          (phase === "hide" ? v.dolls.length : players.length)}
    </button>
  );
  return (
    <>
      <div className={s.timer}>
        <HourglassMedium />
        <b className={seconds <= 10 ? s.urgent : ""}>
          {phase === "end" ? "" : seconds}
        </b>
        <span>{label}</span>
      </div>
      {phase === "seek" && (
        <div className={s.count}>
          {me && !seeker && <div>{me.points} điểm</div>} Còn trốn <b>{left}</b>
        </div>
      )}
      <header className={s.top}>
        <button
          title={ui.keyboard || "Toàn màn hình và khóa phím"}
          onClick={() => c("fullscreen")}
        >
          ⛶ Toàn màn hình
        </button>
        {ui.keyboard && <small>{ui.keyboard}</small>}
        <button aria-label="Âm thanh" onClick={() => c("mute")}>
          {ui.muted ? <SpeakerSlash /> : <SpeakerHigh />}
        </button>
        <button aria-label="Rời trận" onClick={exit}>
          <SignOut />
        </button>
      </header>
      {(phase === "lobby" || phase === "portal") && (
        <LobbyHud
          v={v}
          id={id}
          hunter={name(v.seeker)}
          locked={ui.locked}
          focus={() => c("focus")}
        />
      )}
      {phase === "sync" && (
        <section className={s.modal}>Đang đồng bộ tranh…</section>
      )}
      {!!ui.flash && <div className={s.flash} />}

      {["hide", "seek"].includes(phase) && !ui.painting && !ui.poseMenu && (
        <>
          {!ui.locked && !me?.caught && (
            <button className={s.focus} onClick={() => c("focus")}>
              Nhấp để xoay bằng chuột · Esc để thả
            </button>
          )}
          <div className={s.keys}>
            {seeker && (!solo || phase === "seek") ? (
              <>
                <kbd>Chuột trái</kbd> Bắn sơn <kbd>Chuột phải</kbd>{" "}
                {ui.third ? "Góc thứ nhất" : "Góc thứ ba"}
              </>
            ) : (
              <>
                {phase === "hide" && !waiting && (
                  <>
                    <kbd>Giữ R</kbd>
                    Tư thế · {me && poses[me.pose]}
                    <kbd>F</kbd>Tô màu<kbd>T</kbd>Xoay thân
                  </>
                )}
                <kbd>Chuột phải</kbd>
                {ui.fixed ? "Mở góc nhìn" : "Khóa góc nhìn"}
              </>
            )}
          </div>
          {phase === "hide" && me && <div className={s.ready}>{skip}</div>}
        </>
      )}
      {ui.poseMenu && <PoseWheel page={ui.page} selection={ui.selection} />}
      {phase === "hide" && !me && (
        <>
          <div className={s.aim} />
          <div className={s.help}>
            {ui.practice ||
              "Thợ săn ở lại sảnh · Tập bắn mục tiêu đỏ trong lúc chờ"}
          </div>
        </>
      )}
      {phase === "hide" && me && (
        <>
          {ui.painting && (
            <aside className={s.paint}>
              <strong>
                <PaintBrush /> Hộp màu
              </strong>
              <PaintControls ui={ui} pose={me.pose} command={c} />
              <button aria-pressed={ui.picker} onClick={() => c("sample")}>
                <Eyedropper /> Hút màu · Q
              </button>
              <button onClick={() => c("fill")}>
                <PaintBucket /> Phủ toàn thân
              </button>
              <button onClick={() => c("undo")}>
                <ArrowCounterClockwise /> Hoàn tác · Z
              </button>
              <button onClick={() => c("clear")}>Xóa hết</button>
              <small>{ui.seq === me.seq ? "Đã lưu" : "Đang lưu…"}</small>
              <button onClick={() => c("paint")}>Đóng · F</button>
              {skip}
            </aside>
          )}

          <div className={s.help}>
            {waiting
              ? "Đã sẵn sàng"
              : ui.painting
                ? "Giữ R đổi dáng · Trái tô · Giữ Space hút màu · Giữa xoay · Phải đổi cỡ · Lăn zoom · F đóng"
                : me.climbing
                  ? "Đang bám · Space leo · V xuống · Shift buông"
                  : "WASD đi · Shift chạy · V cúi · Space nhảy vào tường để bám · Enter sẵn sàng"}
          </div>
        </>
      )}
      {phase === "seek" && (
        <>
          {seeker && <div className={s.aim} />}
          <div className={s.help}>
            {v.hint && (
              <strong>
                Tiếng sáo · {v.hint}
                <br />
              </strong>
            )}
            {seeker
              ? v.cool > 0
                ? (v.cool > 0.61 ? "Trượt · " : "") + v.cool.toFixed(1) + " s"
                : "Space nhảy / leo · V cúi / xuống · X nằm / đứng · Shift chạy / buông"
              : me?.caught
                ? "Đã bị bắt · Xem " + name(v.seeker)
                : "Di chuột để nhìn quanh"}
          </div>
        </>
      )}
      {phase === "reveal" && d && (
        <footer className={s.dock}>
          <strong>
            {winner} · {name(d.id)} · {d.caught ? "Đã bị bắt" : "Trốn thoát"} ·{" "}
            {d.points} điểm{" "}
            {d.closest !== null && " · " + d.closest.toFixed(1) + " m"}
          </strong>
          <div>
            {v.dolls.length > 1 && (
              <button onClick={() => c("next")}>Bạn tiếp theo</button>
            )}
            {d.peek && (
              <button aria-pressed={ui.replay} onClick={() => c("replay")}>
                Góc người tìm
              </button>
            )}
            <button aria-pressed={ui.outline} onClick={() => c("outline")}>
              Viền
            </button>
            {skip}
          </div>
        </footer>
      )}
      {phase === "end" && (
        <section className={s.modal}>
          <h1>{v.reason || winner}</h1>
          <p>
            {name(v.seeker)} bắn trúng {v.hits}/{v.shots} lần
          </p>
          {v.dolls
            .slice()
            .sort((a, b) => b.points - a.points)
            .map((p) => (
              <p key={p.id}>
                {name(p.id)} · {p.points} điểm ·{" "}
                {p.caught ? "Đã bị bắt" : "Chưa bị bắt"}
              </p>
            ))}
          <div>
            <button onClick={openLounge} disabled={v.loungeRequested}>
              {v.loungeRequested ? "Đang về sảnh…" : "Về sảnh"}
            </button>
            <button
              className={s.primary}
              disabled={v.again.includes(id) || v.loungeRequested}
              onClick={() => c("again")}
            >
              {v.again.includes(id) ? "Đã đồng ý chơi lại" : "Chơi lại"} {!solo && v.again.length + "/" + players.length}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
