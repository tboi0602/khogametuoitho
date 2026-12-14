import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";

export default function ChaosWorldDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/">← Kho game</Link>
        <span>STICKMAN: CHAOS WORLD</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy">
          <h1>STICKMAN: CHAOS WORLD</h1>
          <p>Hất đối thủ khỏi Công trường, kéo người bằng móc xích hoặc mở cổng ngay giữa cuộc ẩu đả.</p>
          {roomEntry}
          <div className="button-row">
            <ModeLink className="button primary" id="chaos-world" mode="local">Chơi đơn</ModeLink>
            <ModeLink className="button secondary" id="chaos-world" mode="create">Tạo phòng</ModeLink>
          </div>
        </div>
        <div className="detail-art">
          <Image src="/games/chaos-world/cover-1280.webp" alt="Hai người que đỏ và xanh đấu trên dầm thép ở công trường" fill sizes="(max-width: 767px) 100vw, 50vw" />
        </div>
      </section>
      <section className="game-instructions">
        <h2>Cách chơi</h2>
        <p>Rê chuột sang hai bên để vừa chạy vừa ngắm, đưa lên cao để nhảy và chĩa xuống dưới chân để ghìm trụ. Vung tay hoặc vũ khí cận chiến để đánh trúng. Bấm trái để bắn vũ khí tầm xa, bấm phải để dùng kỹ năng, cuộn lên để tương tác và cuộn xuống để ném. Trên điện thoại, kéo trên đấu trường rồi dùng các nút cảm ứng để chiến đấu.</p>
      </section>
    </main>
  );
}
