import { Suspense } from "react";
import PlayClient from "./PlayClient";
import { PartyBar } from "@/components/PartyBar";

export default function PlayPage() {
  return (
    <Suspense fallback={<main className="play-loading"><div className="loading-maze" /><p>Đang mở sảnh chơi...</p></main>}>
      <PlayClient />
      <PartyBar />
    </Suspense>
  );
}
