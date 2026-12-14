import Image from "next/image";
import { ModeLink } from "@/components/ReleaseControls";
import Link from "next/link";

export default function CupDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/">← Kho game</Link>
        <span>Siêu Cúp Sân Mây</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy">
          <h1>Siêu Cúp Sân Mây</h1>
          <p>
            Bóng đá đầu to 1 đấu 1. Canh điểm rơi, bật cao đánh đầu và tung tuyệt chiêu khi đối thủ rời khung
            thành.
          </p>
          {roomEntry}
          <div className="button-row">
            <ModeLink className="button primary" id="sky-cup" mode="create">
              Tạo phòng
            </ModeLink>
            <ModeLink className="button secondary" id="sky-cup" mode="local">
              Hai người cùng máy
            </ModeLink>
          </div>
        </div>
        <div className="detail-art">
          <Image
            src="/games/sky-cup/cover-640.webp"
            alt="Sân bóng lúc hoàng hôn"
            fill
            sizes="(max-width: 767px) 100vw, 50vw"
          />
        </div>
      </section>
      <section className="game-instructions">
        <h2>Cách chơi</h2>
        <p>
          Dùng A/D để chạy, W để nhảy, X để sút và Z để tung tuyệt chiêu khi thanh lực đầy. Cũng có thể dùng
          ←/→, ↑, L và K. Khi chung máy, người bên trái dùng bộ phím chữ, bên phải dùng bộ mũi tên.
        </p>
        <p>
          Bóng luôn nảy. Canh bóng ngang hông rồi nhả nút sút. Giữ lâu để tăng lực và nâng đường bóng. Sút sát
          đất dễ trúng bệ, sút khi nhảy cao dễ vượt xà. Nhảy lên bệ để vào gôn chặn bóng bằng đầu hoặc thân.
        </p>
        <p>
          Hỏa tiễn, Băng long và Lôi điện luân phiên sau mỗi lần tung chiêu trúng bóng. Cú sút hướng về gôn
          đối phương, độ cao và đà chạy vẫn quyết định bóng có vào lưới hay không. Ghi đủ số bàn trước hoặc
          dẫn điểm khi hết giờ để thắng. Nếu hòa, bàn kế tiếp quyết định trận đấu.
        </p>
      </section>
    </main>
  );
}
