import { FilmStrip, Images } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import theme from "../theme/theme.module.css";
import { saveAlbumVideo, videoFormat, videoSeconds } from "./album-video";
import type { Slide } from "./slides";

type Format = "video" | "GIF";

/** Owned by the match so the automatic transition to the album doesn't cancel a recording. */
export function useShowExport() {
  const controller = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => () => controller.current?.abort(), []);

  async function save(format: Format, slides: Slide[], title: string) {
    if (controller.current || !slides.length) return;
    const task = new AbortController();
    controller.current = task;
    setMessage(format === "video" ? "Giữ tab này mở đến khi quay xong." : "Đang tạo GIF…");
    setProgress(0);
    try {
      const write = format === "video" ? saveAlbumVideo : (await import("./album-gif")).saveAlbumGif;
      await write(slides, title, task.signal, setProgress);
      setMessage(`Đã tạo ${format}.`);
    } catch {
      setMessage(task.signal.aborted ? "Đã hủy." : `Chưa tạo được ${format}. Hãy thử lại.`);
    } finally {
      controller.current = null;
      setProgress(null);
    }
  }
  return { save, progress, message, setMessage, cancel: () => controller.current?.abort() };
}

export type ShowExport = ReturnType<typeof useShowExport>;

export function ShowButtons({ job, slides, title, disabled }: {
  job: ShowExport; slides: Slide[]; title: string; disabled?: boolean;
}) {
  if (job.progress !== null) return (
    <button className={theme.button} type="button" onClick={job.cancel}>
      {Math.round(job.progress * 100)}% · Hủy
    </button>
  );
  const supported = videoFormat() !== null;
  return <>
    <button type="button" className={theme.button} disabled={disabled || !supported || !slides.length}
      title={supported ? undefined : "Trình duyệt này chưa hỗ trợ quay video"}
      onClick={() => void job.save("video", slides, title)}>
      <FilmStrip size={20} weight="bold" aria-hidden="true" /> Lưu video {supported && `(${videoSeconds(slides)}s)`}
    </button>
    <button type="button" className={theme.button} disabled={disabled || !slides.length}
      onClick={() => void job.save("GIF", slides, title)}>
      <Images size={22} weight="bold" aria-hidden="true" /> Lưu GIF
    </button>
  </>;
}
