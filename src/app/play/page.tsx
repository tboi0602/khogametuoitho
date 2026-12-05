import { Suspense } from "react";
import PlayClient from "./PlayClient";

export default function PlayPage() {
  return (
    <Suspense fallback={<main className="play-loading"><div className="loading-maze" /><p>Đang mở sảnh chơi...</p></main>}>
      <PlayClient />
    </Suspense>
  );
}
