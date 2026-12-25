"use client";
import { useEffect, useState } from "react";
import { resetRoomSeries } from "../rounds";
import {
  CaretDown,
  CaretUp,
  Compass,
  Crown,
  Footprints,
  List,
  SignOut,
  SpeakerHigh,
  SpeakerSlash,
  X,
} from "@phosphor-icons/react";
import { useLounge, type LoungeProps } from "../controls/use-lounge";
import { nearConsole } from "../../logic/lounge";
import { maps } from "../../logic/maps";
import { settings } from "../../logic/settings";
import { Binoculars } from "./Binoculars";
import Settings from "./Settings";
import styles from "./lounge.module.css";

export default function Lounge(props: LoungeProps) {
  const {
      canvas,
      view,
      menu,
      free,
      role,
      zoom,
      aiming,
      muted,
      error,
      resume,
      toggleMenu,
      toggleMute,
      interact,
      start,
      choose,
    } = useLounge(props),
    me = view.actors.find((a) => a.id === props.playerId);
  const config = settings(props.room.rulesConfig),
    map = maps.find((m) => m.value === config.map)!;
  const panel = props.host && view.panel;
  const [rosterOpen, setRosterOpen] = useState(true);
  useEffect(() => {
    resetRoomSeries(props.transport);
  }, [props.transport]);
  const onlineMembers = props.room.members.filter((m) => m.connected);
  const onlineCount = onlineMembers.length;
  const actorById = new Map(view.actors.map((a) => [a.id, a]));

  return (
    <main className={styles.root}>
      <canvas ref={canvas} aria-label="Bãi tập trong rừng" />

      {role === "hunter" && aiming && !menu && !panel && (
        <Binoculars zoom={zoom} />
      )}

      <div className={styles.leftRail}>
        <header className={styles.heading}>
          <span>TRẠI RỪNG SỒI</span>
          <small>
            Phòng <b>{props.room.code}</b> · {onlineCount}/{props.room.maxPlayers} người ·{" "}
            {map.label}
          </small>
        </header>

        <aside
          className={styles.roster}
          data-collapsed={!rosterOpen}
          aria-label="Người chơi trong sảnh"
        >
          <button
            type="button"
            className={styles.rosterToggle}
            aria-expanded={rosterOpen}
            aria-label={rosterOpen ? "Ẩn danh sách người chơi" : "Hiện danh sách người chơi"}
            onClick={(e) => {
              e.currentTarget.blur();
              setRosterOpen((prev) => !prev);
            }}
          >
            <span>Người chơi</span>
            <b>
              {onlineCount}/{props.room.maxPlayers}
            </b>
            {rosterOpen ? (
              <CaretUp size={14} weight="bold" />
            ) : (
              <CaretDown size={14} weight="bold" />
            )}
          </button>
          {rosterOpen && (
            <ul>
              {onlineMembers.map((member) => {
                const isMe = member.id === props.playerId;
                const actorRole = isMe
                  ? role
                  : (actorById.get(member.id)?.role ?? "deer");
                return (
                  <li key={member.id} data-me={isMe}>
                    <span className={styles.rosterIcon} aria-hidden="true">
                      {actorRole === "hunter" ? (
                        <Compass size={15} weight="duotone" />
                      ) : (
                        <Footprints size={15} weight="duotone" />
                      )}
                    </span>
                    <span className={styles.rosterName}>
                      {member.name}
                      {isMe ? " (Bạn)" : ""}
                    </span>
                    {member.host && (
                      <span className={styles.hostCrown} title="Chủ phòng">
                        <Crown size={13} weight="fill" />
                      </span>
                    )}
                    <small className={styles.rosterTag}>
                      {actorRole === "hunter" ? "Thợ săn" : "Hươu"}
                    </small>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      <div className={styles.topRight}>
        <button
          type="button"
          className={styles.iconBtn}
          aria-pressed={!muted}
          aria-label={muted ? "Bật nhạc sảnh" : "Tắt nhạc sảnh"}
          title={muted ? "Bật nhạc sảnh" : "Tắt nhạc sảnh"}
          onClick={(e) => {
            e.currentTarget.blur();
            toggleMute();
          }}
        >
          {muted ? <SpeakerSlash size={20} /> : <SpeakerHigh size={20} />}
        </button>
        <button
          type="button"
          className={styles.menuBtn}
          aria-expanded={menu}
          aria-label={menu ? "Đóng hướng dẫn" : "Mở hướng dẫn"}
          onClick={(e) => {
            e.currentTarget.blur();
            toggleMenu();
          }}
        >
          {menu ? <X size={20} /> : <List size={20} />}
        </button>
      </div>

      <div className={styles.identity}>
        <span className={styles.rolePill}>
          {role === "hunter" ? (
            <Compass size={18} weight="duotone" />
          ) : (
            <Footprints size={18} weight="duotone" />
          )}
          {role === "hunter" ? "THỢ SĂN" : "HƯƠU"}
        </span>
        <small>Nhấn Ctrl để hiện chuột và tiếp tục điều khiển</small>
      </div>

      {role === "hunter" && !aiming && !menu && !panel && (
        <span className={styles.reticle}>+</span>
      )}

      {!menu && !panel && free && (
        <button className={styles.resume} onClick={resume}>
          Nhấp để điều khiển · Ctrl để hiện chuột
        </button>
      )}

      {!menu &&
        !panel &&
        props.host &&
        me &&
        nearConsole(me) &&
        !view.seconds && (
          <button className={styles.interact} onClick={interact}>
            <kbd>E</kbd> Mở trạm khởi hành
          </button>
        )}

      {view.panel && !props.host && !menu && (
        <aside className={styles.preview}>
          <small>CHỦ PHÒNG ĐANG CÀI ĐẶT</small>
            <strong>{map.label} · {config.mapSize}×{config.mapSize}</strong>
          <span>
            {config.timers.hide}s đi trốn · {config.timers.day}s đi săn ·{" "}
            {config.timers.night}s săn ngược
          </span>
          <small>Bạn vẫn có thể tập luyện trong lúc chờ</small>
        </aside>
      )}

      {view.seconds > 0 && (
        <div className={styles.countdown}>
          <small>CHUYẾN ĐI SẮP BẮT ĐẦU</small>
          <strong>{view.seconds}</strong>
        </div>
      )}

      {menu && !panel && (
        <div className={styles.backdrop}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Hướng dẫn và phòng chờ"
          >
            <div className={styles.modalHead}>
              <div>
                <small>PHÒNG {props.room.code} · TẬP LUYỆN TỰ DO</small>
                <h1>Làm quen trước chuyến đi</h1>
              </div>
              <button
                type="button"
                className={styles.soundToggle}
                aria-pressed={!muted}
                onClick={toggleMute}
              >
                {muted ? <SpeakerSlash size={18} /> : <SpeakerHigh size={18} />}
                <span>{muted ? "Bật nhạc" : "Đang phát"}</span>
              </button>
            </div>
            <p>
              Đổi vai chỉ áp dụng trong sảnh. Vai trong trận do luật phòng quyết
              định.
            </p>
            <div className={styles.roles}>
              <button
                type="button"
                aria-pressed={role === "deer"}
                onClick={() => choose("deer")}
              >
                <strong>
                  <Footprints size={20} weight="duotone" /> Hươu
                </strong>
                <span>Di chuyển linh hoạt, nhảy và lướt</span>
              </button>
              <button
                type="button"
                aria-pressed={role === "hunter"}
                onClick={() => choose("hunter")}
              >
                <strong>
                  <Compass size={20} weight="duotone" /> Thợ săn
                </strong>
                <span>Góc nhìn thứ nhất, tập ngắm và bắn cung</span>
              </button>
            </div>
            <dl className={styles.keys}>
              <dt>
                <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>
              </dt>
              <dd>Di chuyển theo hướng nhìn</dd>
              <dt>Chuột</dt>
              <dd>Xoay camera · phím mũi tên cũng điều khiển hướng</dd>
              <dt>
                <kbd>Shift</kbd>
              </dt>
              <dd>Chạy nhanh</dd>
              <dt>
                <kbd>Ctrl</kbd>
              </dt>
              <dd>Mở chuột / tiếp tục điều khiển</dd>
              {role === "deer" ? (
                <>
                  <dt>
                    <kbd>Space</kbd> / <kbd>R</kbd>
                  </dt>
                  <dd>Nhảy / lướt</dd>
                  <dt>
                    <kbd>Q</kbd> / <kbd>E</kbd>
                  </dt>
                  <dd>Trêu chọc / cúi ăn</dd>
                </>
              ) : (
                <>
                  <dt>Chuột trái / <kbd>F</kbd></dt>
                  <dd>Giữ kéo cung, thả để bắn vào bia tập</dd>
                  <dt>Chuột phải / lăn</dt>
                  <dd>Ống nhòm / thay độ phóng đại 2×–8×</dd>
                </>
              )}
            </dl>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.exit}
                onClick={props.onExit}
              >
                <SignOut size={18} />
                Thoát game
              </button>
              <button
                type="button"
                className={styles.primary}
                onClick={resume}
              >
                Tiếp tục tập luyện
              </button>
            </div>
          </section>
        </div>
      )}

      {panel && (
        <div className={styles.backdrop}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Máy điều khiển phòng"
          >
            <small>TRẠM KHỞI HÀNH</small>
            <h1>Chuẩn bị chuyến đi</h1>
            <p>Cả nhóm nhìn thấy thay đổi và vẫn có thể tập luyện.</p>
            <Settings
              online
              occupied={props.room.members.length}
              value={props.room.rulesConfig}
              onChange={props.onChange}
            />
            <div className={styles.actions}>
              <button type="button" className={styles.exit} onClick={interact}>
                Đóng · Tiếp tục tập luyện
              </button>
              <button
                type="button"
                className={styles.primary}
                disabled={onlineCount < props.room.minPlayers}
                onClick={start}
              >
                Khởi hành · 5 giây
              </button>
            </div>
          </section>
        </div>
      )}

      {error && (
        <div role="alert" className={styles.error}>
          {error}
          <button type="button" onClick={props.onExit}>
            Rời phòng
          </button>
        </div>
      )}
    </main>
  );
}
