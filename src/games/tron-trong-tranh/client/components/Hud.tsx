import { GameDialog, KeyGuide, MenuTrigger } from "./GameDialog";
import { QualityPicker } from "./QualityPicker";
import type { QualityMode, QualityTier } from "../rendering/quality/tiers";
import chrome from "./game-dialog.module.css";
import LobbyHud from "./LobbyHud";
import PoseWheel from "./PoseWheel";
import { SpeakerHigh, SpeakerSlash, SignOut } from "@phosphor-icons/react";
import { whistleCooldown } from "../../logic/actions";
import { schema } from "../../logic/settings";
import PaintPanel from "./PaintPanel";
import RulesEditor from "./RulesEditor";
import type { View } from "../../logic/rules";
import type { Player } from "@/core/game/contracts";
import type { Status } from "../controls/input";
import s from "../game.module.css";
import { useEffect, useState } from "react";
import WaitingGames from "./WaitingGames";
import MatchBar from "./MatchBar";
import Scoreboard from "./Scoreboard";

type Props = {
  v: View;
  ui: Status;
  id: string;
  players: Player[];
  exit: () => void;
  openLounge: () => void;
  host: boolean;
  canConfigure?: boolean;
  rulesConfig?: unknown;
  onRulesChange?: (value: unknown) => void;
  quality?: { mode: QualityMode; tier: QualityTier; onChange: (m: QualityMode) => void };
  command: (k: string, n?: number) => void;
};
export default function Hud({
  v,
  ui,
  id,
  players,
  exit,
  openLounge,
  host,
  canConfigure = false,
  rulesConfig,
  onRulesChange,
  quality,
  command: c,
}: Props) {
  const [stationOpen, setStationOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    c(menu || stationOpen ? "menu-open" : "menu-close");
  }, [menu, stationOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = (key: string) => players.find((p) => p.id === key)?.name ?? key;
  const me = v.dolls.find((d) => d.id === id),
    seeker = v.seeker === id;
  const { phase, solo } = v;
  const paintable =
    !!me && !me.caught && (phase === "hide" || (phase === "seek" && !seeker));
  const callWait = me?.whistle
    ? Math.max(0, Math.ceil(whistleCooldown - me.whistle.at + v.time))
    : 0;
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
    hide: me ? "Đi trốn" : "Tập bắn và tô màu",
    sync: "Chốt màu",
    seek: seeker ? "Đi tìm" : me?.caught ? "Quan sát" : "Đang trốn",
    reveal: "Bật mí",
    end: "Kết quả",
  }[phase];
  // Keys follow the role being played right now: in solo practice the same
  // player hides during the hide phase and hunts during the seek phase.
  const hunting =
    seeker &&
    phase !== "lobby" &&
    phase !== "portal" &&
    (phase === "seek" || !me);
  const watchKeys: [string, string][] = [
    ["1 – 9", "Xem chỗ trốn của người khác"],
    ["0 hoặc Esc", "Thôi xem"],
  ];
  const roleKeys: [string, string][] = hunting
    ? [
        ["Chuột trái", "Bắn sơn"],
        ...(phase === "hide" ? [["F", "Mở hộp màu"] as [string, string]] : []),
        ["V", "Cúi hoặc leo xuống"],
        ["X", "Nằm hoặc đứng"],
      ]
    : me?.caught
      ? watchKeys
      : [
          ["F", "Mở hộp màu"],
          ["R", "Giữ để chọn tư thế"],
          ["T", "Xoay thân"],
          ["V", "Cúi hoặc leo xuống"],
          ["Space khi bám", "Leo lên, kể cả khi giữ Shift"],
          ["Shift khi bám", "Thả Space để buông tường"],
          ...(phase === "seek"
            ? ([["Q", "Huýt sáo mỗi 3 giây"]] as [string, string][])
            : []),
          ...(phase === "lobby" || phase === "portal"
            ? []
            : phase === "seek"
              ? watchKeys
              : ([["Enter", "Trốn xong"], ...watchKeys] as [string, string][])),
        ];
  const inMatch = phase !== "lobby" && phase !== "portal";
  const hiders = !inMatch
    ? []
    : v.dolls.length
      ? v.dolls.map((d) => ({ id: d.id, caught: d.caught }))
      : players
          .filter((p) => !v.seekers.includes(p.id))
          .map((p) => ({ id: p.id, caught: false }));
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
      <div hidden={menu || stationOpen}>
        <MatchBar
          hiders={hiders}
          seekers={inMatch ? v.seekers : []}
          seconds={phase === "end" ? null : seconds}
        />
        {v.hint && phase === "seek" && (
          <div className={s.whistle}>Tiếng sáo · {v.hint}</div>
        )}
      </div>
      <div hidden={menu || stationOpen || ui.painting}>
        {["hide", "seek", "reveal"].includes(phase) && (
          <Scoreboard
            rows={v.dolls.map((d) => ({
              id: d.id,
              name: name(d.id),
              points: d.points,
              caught: d.caught,
            }))}
            me={id}
            hidden={!solo && v.seekers.includes(id) && phase !== "reveal"}
            watchable={ui.watchable}
            watching={ui.watch}
          />
        )}
      </div>
      {!menu && !stationOpen && <MenuTrigger open={() => setMenu(true)} />}
      {menu && (
        <GameDialog
          caption={`Trốn trong tranh · ${label}`}
          title="Điều khiển"
          close={() => setMenu(false)}
          actions={
            <>
              <button onClick={exit}>
                <SignOut /> Rời trận
              </button>
              <button onClick={() => setMenu(false)}>Tiếp tục</button>
            </>
          }
        >
          {quality && (
            <QualityPicker
              mode={quality.mode}
              activeTier={quality.tier}
              onChange={quality.onChange}
            />
          )}
          <KeyGuide
            rows={[
              ["W A S D", "Di chuyển"],
              ["Chuột", "Xoay góc nhìn"],
              ["Shift", "Chạy nhanh"],
              ["Space", "Nhảy"],
              ...roleKeys,
              ["Ctrl", "Hiện hoặc ẩn chuột"],
            ]}
          />
          {ui.painting && (
            <p>
              Chuột trái tô màu · Giữ Space hút màu · Chuột giữa xoay · Chuột
              phải đổi cỡ · Lăn để zoom
            </p>
          )}
          <div className={chrome.tools}>
            <button onClick={() => c("mute")}>
              {ui.muted ? <SpeakerSlash /> : <SpeakerHigh />}
              {ui.muted ? "Bật âm thanh" : "Tắt âm thanh"}
            </button>
            <button onClick={() => c("fullscreen")}>Toàn màn hình</button>
            {host && <button onClick={openLounge}>Về sảnh</button>}
            {phase === "lobby" && canConfigure && onRulesChange && (
              <button
                onClick={() => {
                  setMenu(false);
                  setStationOpen(true);
                }}
              >
                Máy trạm
              </button>
            )}
          </div>
          {ui.keyboard && <small>{ui.keyboard}</small>}
          {phase === "hide" && seeker && !solo && <WaitingGames />}
        </GameDialog>
      )}
      {stationOpen && canConfigure && onRulesChange && (
        <GameDialog
          caption="Máy trạm phòng tranh"
          title="Cài đặt trận"
          close={() => setStationOpen(false)}
          actions={
            <button onClick={() => setStationOpen(false)}>Đóng máy trạm</button>
          }
        >
          <RulesEditor
            schema={schema}
            value={rulesConfig}
            onChange={onRulesChange}
          />
        </GameDialog>
      )}
      <div hidden={menu || stationOpen}>
        {(phase === "lobby" || phase === "portal") && (
          <LobbyHud
            v={v}
            id={id}
            hunter={v.seekers.map(name).join(", ")}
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
                Nhấp để điều khiển
              </button>
            )}
            {phase === "hide" && me && <div className={s.ready}>{skip}</div>}
          </>
        )}
        {(phase === "lobby" || (phase === "hide" && !me)) && ui.painting && (
          <PaintPanel
            ui={ui}
            pose={v.lobby.find((p) => p.id === id)?.pose ?? 0}
            command={c}
            saved={ui.saved}
          />
        )}
        {ui.watch && !ui.painting && (
          <div className={s.watch}>
            Đang xem <b>{name(ui.watch)}</b>
          </div>
        )}
        {ui.poseMenu && (
          <PoseWheel
            page={ui.page}
            selection={ui.selection}
            climbing={me?.climbing}
          />
        )}
        {phase === "hide" && !me && !ui.painting && (
          <>
            <div className={s.aim} />
            {ui.practice && <div className={s.help}>{ui.practice}</div>}
          </>
        )}
        {paintable && me && (
          <>
            {ui.painting && (
              <PaintPanel
                ui={ui}
                pose={me.pose}
                saved={ui.seq === me.seq}
                command={c}
              >
                {phase === "hide" && skip}
              </PaintPanel>
            )}
          </>
        )}
        {phase === "seek" && (
          <>
            {seeker && <div className={s.aim} />}
            {paintable &&
              !ui.painting &&
              !ui.poseMenu &&
              !ui.watch &&
              !menu && (
                <button
                  className={s.call}
                  disabled={callWait > 0}
                  onClick={() => c("whistle")}
                >
                  <kbd>Q</kbd> {callWait ? `Chờ ${callWait}s` : "Huýt sáo"}
                </button>
              )}
            {seeker && v.cool > 0 && (
              <div className={s.cool}>
                {(v.cool > 0.61 ? "Trượt · " : "") + v.cool.toFixed(1) + " s"}
              </div>
            )}
          </>
        )}
        {phase === "reveal" && d && (
          <footer className={s.dock}>
            <strong>
              {winner} · {name(d.id)} · {d.caught ? "Đã bị bắt" : "Trốn thoát"}{" "}
              · {d.points} điểm{" "}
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
              {v.seekers.map(name).join(", ")} bắn trúng {v.hits}/{v.shots} lần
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
                {v.again.includes(id) ? "Đã đồng ý chơi lại" : "Chơi lại"}{" "}
                {!solo && v.again.length + "/" + players.length}
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
