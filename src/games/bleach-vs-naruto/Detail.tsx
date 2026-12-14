import { ModeLink } from "@/components/ReleaseControls";
import Link from "next/link";
import Image from "next/image";

export default function FightDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/">← Kho game</Link></header>
    <section className="game-detail-hero">
      <div className="detail-copy"><h1>Naruto vs One Piece</h1>
        <p>Bản mod Anime M.U.G.E.N của Kizuma Gaming và Makoto Itou. Chọn trong 219 phiên bản đấu sĩ và 44 trợ thủ từ Naruto và One Piece. Hai người có thể đấu trên một bàn phím hoặc vào cùng phòng online.</p>
        {roomEntry}
          <div className="button-row"><ModeLink className="button primary" id="bleach-vs-naruto" mode="create">Tạo phòng</ModeLink>
          <ModeLink className="button secondary" id="bleach-vs-naruto" mode="local">Chơi cùng máy</ModeLink></div>
      </div>
      <div className="detail-art"><Image src="/games/bleach-vs-naruto/cover-1280.webp" alt="Naruto vs One Piece" fill sizes="(max-width:767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions"><h2>Đấu hai người</h2><p>Khi chơi cùng máy, chọn SINGLE PLAY rồi SINGLE VS PEOPLE. Phòng online vào thẳng màn chọn nhân vật. Mỗi người chọn một đấu sĩ và một trợ thủ. Chủ phòng chọn bản đồ. Trong phòng online, cả hai dùng WASD và J/K/L/U/I/O trên bàn phím của mình. Cả hai máy cùng tải và chạy game.</p></section>
  </main>;
}
