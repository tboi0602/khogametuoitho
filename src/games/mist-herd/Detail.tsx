import styles from "./detail.module.css";
import { maps } from "./logic/maps";
import { ModeLink } from "@/components/ReleaseControls";
import Link from "next/link";
import Image from "next/image";
export default function Detail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className={"detail-page " + styles.detail}>
      <header className="compact-header">
        <Link href="/">← Kho game</Link>
        <span>Giả nai</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy">
          <small>Trốn tìm 3D · 2–10 người</small>
          <h1>Giả nai</h1>
          <p>
            Con hươu vừa nhảy lên có phải bạn mình không? Rủ 2–10 người vào rừng
            trốn tìm hoặc luyện tập một mình với máy.
          </p>
          {roomEntry}
          <div className="button-row">
            <ModeLink
              className="button primary"
              id="mist-herd" mode="create"
            >
              Tạo phòng
            </ModeLink>
            <ModeLink
              className="button secondary"
              id="mist-herd" mode="local"
            >
              Chơi với máy
            </ModeLink>
          </div>
        </div>
        <div className="detail-art">
          <Image
            src="/games/mist-herd/cover-1280.webp"
            alt="Hươu nấp sau gốc cây khi thợ săn đi tìm trong rừng"
            fill
            sizes="(max-width: 767px) 100vw, 50vw"
          />
        </div>
      </section>
      <section aria-label="Bản đồ" className={styles.worlds}>
        {maps.map((m) => (
          <article key={m.value}>
            <Image
              src={"/games/mist-herd/" + m.value + "-vista.webp"}
              width={400}
              height={200}
              alt=""
            />
            <strong>{m.label}</strong>
            <span>{m.caption}</span>
          </article>
        ))}
      </section>
      <section className="game-instructions">
        <h2>Cách chơi</h2>
        <p>
          Chọn bản đồ trước khi vào rừng. Trong phòng hai người, hai bạn đổi vai
          mỗi ván. Từ ba người trở lên, trò chơi bốc thăm thợ săn cho từng ván.
        </p>
        <p>
          Di chuyển bằng WASD, di chuột hoặc dùng ← → để xoay, giữ Shift để
          chạy. Nhấn Ctrl để hiện hoặc khóa lại chuột, M để bật tắt âm thanh.
          Trên màn hình cảm ứng, giữ các nút phía dưới để chơi.
        </p>
        <p>
          <strong>Thợ săn</strong> mặc định có thể đi quanh nhà gỗ trong 10 giây
          đầu. Khi hết giờ, đến gần cửa và nhấn E để mở. Sau đó bạn có 90 giây
          để tìm hươu giả dạng bằng cung phép. Giữ chuột phải để dùng ống nhòm
          2×. Lăn chuột để phóng tới 8× hoặc thu nhỏ, thả chuột phải để nhìn
          bình thường. Giữ chuột trái hoặc F để kéo cung, thả để bắn. Mỗi lần
          bắn nhầm hươu rừng mất một điểm tỉnh táo.
        </p>
        <p>
          <strong>Hươu</strong> có thể giữ E để cúi ăn, tới gần bụi quả đỏ trong
          vòng 2 m để hồi độ no và nhấn Q để trêu. Chạy nhanh hoặc nhấn Space để
          nhảy sẽ khiến hươu đứng trên hai chân. Chạy tốn sức hơn đi bộ. Hết độ
          no là bị loại. Nhấn R để xì hơi bật tới theo hướng di chuyển, hồi sau
          7 giây. Quả nhỏ, vừa và lớn lần lượt hồi 15, 30 và 50 điểm no. Khi còn
          là hươu, bạn thấy dấu thợ săn xuyên vật cản.
        </p>
        <p>
          <strong>Săn ngược</strong> bắt đầu khi hết giờ hoặc thợ săn bắn nhầm
          ba lần (trong 30 giây cuối ngày trời chuyển dần sang hoàng hôn báo hiệu
          trăng máu sắp lên). Khi hóa quỷ, bạn nhìn từ góc thứ nhất và mất dấu
          chỉ vị trí thợ săn. Bạn có 25 giây để áp sát rồi nhấn chuột trái hoặc F
          để vồ thợ săn. Thợ săn có thể chạy về nhà gỗ, nhấn E để mở hoặc đóng
          cửa, và nhấn <strong>F hoặc chuột trái</strong> bên trong cửa đóng để{" "}
          <strong>chốt cửa 1 lần/ván</strong> (quỷ phải vồ 3 lần mới phá vỡ).
          Nếu thoát được, thợ săn thắng.
        </p>
        <p>
          <strong>Cài đặt trận đấu & Bảng điểm phòng</strong> cho phép chỉnh đội
          hình, số NPC, thời lượng các giai đoạn và bật/tắt{" "}
          <em>Chốt cửa ban đêm</em>. Điểm phòng được cộng dồn qua các ván chơi
          lại và đặt lại khi về sảnh. Khi chơi đơn, máy đảm nhận các vai còn
          lại. Lội nước làm chậm bước, hãy tìm cầu gỗ để qua sông nhanh hơn.
        </p>
        <p>
          <strong>Khi bị loại</strong>, dùng chuột và WASD để bay tự do, Space
          để lên và C để xuống. Khi ván kết thúc, nhấn Enter hoặc chọn Chơi lại.
          Ván mới bắt đầu khi tất cả người còn trong phòng đồng ý.
        </p>
      </section>
    </main>
  );
}
