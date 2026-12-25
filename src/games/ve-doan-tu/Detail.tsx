import Image from "next/image";
import Link from "next/link";
import { ModeLink } from "@/components/ReleaseControls";

export default function VeDoanTuDetail({
  roomEntry,
}: {
  roomEntry: React.ReactNode;
}) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/">← Kho game</Link>
        <span>Vẽ Đoán Từ</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy reveal">
          <p className="kicker">Vẽ &amp; đoán · 2–10 người</p>
          <h1>Vẽ Đoán Từ</h1>
          <p>
            Mỗi lượt một người vẽ từ bí mật trên bảng trắng với đủ bút, đổ màu,
            hình khối và phun sơn. Đoán càng nhanh điểm càng cao — từ đã chơi
            tự động loại khỏi kho ở các ván sau.
          </p>
          {roomEntry}
          <div className="button-row">
            <ModeLink className="button primary" id="ve-doan-tu" mode="create">
              Tạo phòng
            </ModeLink>
          </div>
        </div>
        <div className="detail-art reveal delay-1" aria-hidden="true">
          <Image
            src="/games/ve-doan-tu/cover-1280.webp"
            alt="Ảnh minh hoạ game Vẽ Đoán Từ"
            width={640}
            height={480}
            style={{
              width: "100%",
              height: "auto",
              borderRadius: 16,
              border: "2px solid var(--line)",
              boxShadow: "var(--shadow-lg)",
            }}
          />
        </div>
      </section>
      <section className="game-instructions">
        <div>
          <h2>Tam sao thất bản</h2>
          <p>
            Chế độ cho 3–10 người: ai cũng ra một từ rồi chuyền tay nhau vẽ, đoán,
            vẽ lại. Không ai nhận lại từ của mình. Cuối ván cả phòng xem từng
            chuỗi biến dạng ra sao và lưu lại thành ảnh hoặc video.
          </p>
        </div>
        <div>
          <h2>Vẽ nối tiếp</h2>
          <p>
            Ra một từ khoá, vẽ phần đầu rồi chuyền cho người kế. Người sau thấy
            từ khoá nhưng chỉ thấy mép dưới bức tranh của bạn, và phải vẽ nối
            vào. Cuối ván các phần ghép lại thành một bức tranh dài. Từ 2 người.
          </p>
        </div>
        <div>
          <h2>Vẽ nhanh, đoán chuẩn</h2>
          <p>
            Người vẽ chọn 1 trong 3 từ gợi ý rồi vẽ trong 80 giây. Những người
            khác gõ đáp án (không cần gõ dấu). Từ khoảng nửa lượt, từng chữ cái
            sẽ hiện dần trên các ô trống. Đáp án đúng sẽ tự động ẩn để
            không làm lộ từ cho người chưa đoán được.
          </p>
        </div>
        <div>
          <h2>Cách tính điểm</h2>
          <p>
            Đoán càng sớm điểm càng cao (100–450 điểm, thưởng thêm cho 3 người
            đoán đúng đầu tiên). Người vẽ nhận điểm trung bình của cả phòng cộng
            thưởng +50 khi tất cả đều đoán trúng.
          </p>
        </div>
        <div>
          <h2>29 chủ đề với hơn 2.400 gợi ý</h2>
          <p>
            Từ nhảy dây giờ ra chơi đến đứt quai dép, mèo nằm trên bàn phím hay
            gói bánh chưng ở nhà bà. Chọn chủ đề cả nhóm thích hoặc bật mức dễ
            để bắt đầu với những hình quen thuộc.
          </p>
        </div>
      </section>
    </main>
  );
}
