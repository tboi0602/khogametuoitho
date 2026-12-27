import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";

export default function Detail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/">← Kho game</Link>
        <span>Trốn tìm</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy">
          <p className="kicker">Trốn tìm 3D · 2–10 người · Máy tính</p>
          <h1>Trốn tìm</h1>
          <p>
            Chọn một trong năm bản đồ, tìm góc trốn, tạo dáng và tô nhân vật cho
            khớp với cảnh vật. Càng ở gần người tìm mà không bị phát hiện, bạn
            càng được nhiều điểm.
          </p>
          {roomEntry}
          <div className="button-row">
            <ModeLink
              id="tron-trong-tranh"
              mode="create"
              className="button primary"
            >
              Tạo phòng
            </ModeLink>
            <ModeLink
              id="tron-trong-tranh"
              mode="local"
              className="button secondary"
            >
              Tập một mình
            </ModeLink>
          </div>
          <p>
            Chủ phòng chọn chế độ: Thường (1 người tìm, bị bắt là bị loại),
            Increasing Oni (1 người tìm, bị bắt sẽ thành người tìm) hoặc Double
            (2 người tìm ngay từ đầu).
          </p>
          <p>
            Khi tập, bạn sẽ đổi vai để tìm lại chính mình và hai nhân vật khác.
            Nhấp vào cảnh để xoay bằng chuột. WASD di chuyển, Space nhảy và leo,
            F mở hộp màu. Trong lúc chờ, người tìm có thể đi lại và tô màu trong
            khu tập bắn. Người trốn giữ R để chọn tư thế cả khi đang bị tìm.
            Người tìm bắn sơn bằng chuột trái, đổi góc nhìn bằng
            chuột phải.
          </p>
        </div>
        <div className="detail-art">
          <Image
            src="/games/tron-trong-tranh/cover-1280.webp"
            alt="Người tìm cầm súng sơn nhắm về phía bạn đang ngụy trang trên tường ở nông trại"
            fill
            sizes="(max-width: 767px) 100vw, 50vw"
          />
        </div>
      </section>
    </main>
  );
}
