import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import ClipStudio from "@/games/long-tieng/studio/ClipStudio";

export const metadata: Metadata = { title: "Tạo video · Lồng Tiếng" };

export default function DubStudioPage() {
  return (
    <main>
      <div className="page-shell">
        <header className="compact-header"><Link href="/games/long-tieng/"><ArrowLeft size={20} /> Lồng Tiếng</Link><span>Tạo video</span></header>
        <ClipStudio />
      </div>
    </main>
  );
}
