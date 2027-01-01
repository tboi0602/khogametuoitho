import type { Metadata } from "next";
import { Suspense } from "react";
import PartyClient from "./PartyClient";

export const metadata: Metadata = { title: "Phòng chung · Kho game lỏ" };

export default function PartyPage() {
  return (
    <Suspense fallback={<main className="play-loading"><div className="loading-maze" /><p>Đang mở phòng chung...</p></main>}>
      <PartyClient />
    </Suspense>
  );
}
