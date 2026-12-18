import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Crosshair, Keyboard, ShareNetwork } from "@phosphor-icons/react/dist/ssr";

// Server-rendered landing content for /games/tank-maze/.
export default function TankMazeDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/"><ArrowLeft size={20} /> Kho game</Link>
        <span>Bắn xe tăng</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy reveal">
          <p className="kicker">Đối kháng realtime cho 2–10 người</p>
          <h1>Đạn nảy tường.<br />Bạn nảy số.</h1>
          <p>Lái xe tăng qua mê cung, tính góc phản xạ và đạt 5 điểm trước đối thủ.</p>
          {roomEntry}
          <div className="button-row">
            <ModeLink className="button primary" id="tank-maze" mode="create">Tạo phòng <ArrowRight size={19} /></ModeLink>
            <ModeLink className="button secondary" id="tank-maze" mode="local">Chơi local</ModeLink>
          </div>
        </div>
        <div className="detail-art reveal delay-1">
          <Image src="/games/tank-maze/cover-1280.webp" alt="Xe tăng bắn đạn nảy tường trong mê cung" fill priority sizes="(max-width: 767px) 100vw, 50vw" />
        </div>
      </section>

      <section className="game-instructions" aria-labelledby="instructions-title">
        <div className="detail-section-heading">
          <p className="kicker">Hướng dẫn trong game</p>
          <h2 id="instructions-title">Cách chơi Bắn xe tăng</h2>
        </div>
        <div className="rules-grid">
          <article><Keyboard size={30} /><h3>Điều khiển</h3><p>WASD để di chuyển, Space để bắn. Người chơi thứ hai dùng phím mũi tên và Enter ở chế độ local.</p></article>
          <article><Crosshair size={30} /><h3>Luật thắng</h3><p>Mỗi vòng, xe sống cuối nhận 1 điểm. Hai xe bị hạ cùng tick thì vòng hòa. Ai đạt 5 điểm trước sẽ thắng.</p></article>
          <article><ShareNetwork size={30} /><h3>Chơi online</h3><p>Host giữ trạng thái chính. Khách gửi thao tác và nhận snapshot qua kết nối WebRTC trực tiếp.</p></article>
        </div>
      </section>
      <section className="controls-strip">
        <div><span>Di chuyển</span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>
        <div><span>Xoay</span><kbd>←</kbd><kbd>→</kbd></div>
        <div><span>Bắn</span><kbd>SPACE</kbd></div>
      </section>
    </main>
  );
}
