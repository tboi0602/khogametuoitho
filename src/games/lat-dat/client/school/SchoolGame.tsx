"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MatchLoading } from "../components/MatchLoading";
import PauseMenu from "../components/PauseMenu";
import PerfOverlay from "../components/PerfOverlay";
import { runSchool, type Hud, type SchoolProps } from "./session";
import { SchoolHud } from "./SchoolHud";
import game from "../game.module.css";
import s from "./school.module.css";

function menuContent(h: Hud, props: SchoolProps) {
  const solo = props.mode === "local";
  const context = "Lật Đật · SOLO · THCS Nguyễn Thái Bình";
  const waiting = props.mode === "guest" ? "Chờ chủ phòng bắt đầu…" : undefined;
  if (h.phase === "ready")
    return {
      name: "Trốn Tìm",
      context,
      waiting,
      action: "Bắt đầu đếm 5 → 100",
      lead: solo
        ? "Bịt mắt đếm 5, 10, 15 … 100 tại Cột Cờ rồi đi tìm " +
          h.total +
          " bạn Lật Đật trong trường! Nhấn F để ôm khiêng bạn về Cột Cờ — cẩn thận các bạn khác chạy tới chạm giải cứu!"
        : "Người đi tìm bịt mắt tại Cột Cờ đếm 5 → 100 rồi đi bắt. Khi bắt (F) phải khiêng người trốn về Cột Cờ; đồng đội trốn chạm vào người bị giữ (hoặc ủi người bắt) để giải cứu!",
    };
  if (h.phase === "end") {
    const won = h.seeking === (h.found === h.total);
    return {
      context: "Trốn Tìm · Ván " + h.round,
      waiting,
      action: "Chơi ván mới",
      name: won ? "Bạn thắng!" : "Hẹn ván sau!",
      lead:
        h.found === h.total
          ? "Đã đưa đủ cả " + h.total + " bạn về Cột Cờ!"
          : "Còn " + (h.total - h.found) + " bạn trốn thành công!",
    };
  }
  return {
    context: solo ? "SOLO · Tạm dừng" : "SOLO · Trận vẫn tiếp tục",
    name: "Trốn Tìm",
    action: "Tiếp tục",
    lead: solo ? "Đã đưa " + h.found + "/" + h.total + " bạn về Cột Cờ." : h.seekerName + " đang đi tìm.",
  };
}

export default function SchoolGame(props: SchoolProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const session = useRef<ReturnType<typeof runSchool> | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [error, setError] = useState("");
  const [perf, setPerf] = useState(false);
  const [enteredRound, setEnteredRound] = useState(0);
  useEffect(() => {
    latest.current = props;
  }, [props]);
  useEffect(() => {
    const active = runSchool(
      canvas.current!,
      () => latest.current,
      setHud,
      (reason) => {
        console.error(reason);
        setError("Không tải được sân trường. Hãy kiểm tra WebGL 2 và tải lại trang.");
      },
      () => setPerf((old) => !old),
    );
    session.current = active;
    return () => {
      session.current = null;
      active.dispose();
    };
  }, [props.matchId]);
  const read = useCallback(() => session.current?.stats() ?? null, []);
  const start = hud?.phase === "ready",
    end = hud?.phase === "end";
  const join = props.mode === "guest" && hud && !start && !end && !hud.locked && enteredRound !== hud.round;
  const menu = hud && (start || end || (!hud.locked && !join)) ? menuContent(hud, props) : null;
  return (
    <main className={game.shell} data-playing={hud?.locked}>
      <canvas ref={canvas} className={game.canvas} aria-label="Sân trường Nguyễn Thái Bình" />
      {error || !hud ? (
        <MatchLoading map="old-school" error={error} onExit={props.onExit} />
      ) : menu ? (
        <PauseMenu
          name={menu.name}
          school={menu}
          train={false}
          first={start}
          waitingForHost={!!menu.waiting}
          quality={hud.quality}
          onQuality={(q) => session.current?.quality(q)}
          onExit={props.onExit}
          onLounge={props.onOpenLounge}
          onResume={() => session.current?.play()}
        />
      ) : (
        <SchoolHud hud={hud} self={props.playerId} />
      )}
      {join && (
        <button
          type="button"
          className={s.join}
          onClick={() => {
            setEnteredRound(hud.round);
            session.current?.play();
          }}
        >
          Bấm để vào sân
        </button>
      )}
      {perf && <PerfOverlay read={read} />}
    </main>
  );
}
