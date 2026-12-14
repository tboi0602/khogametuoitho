import { ModeLink } from "@/components/ReleaseControls";
import Link from "next/link";
import { CardFace } from "./client/components/CardFace";
import styles from "./client/table.module.css";

export default function TienLenDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/">← Kho game</Link><span>Tiến Lên</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal">
        <p className="kicker">Game bài · 2–4 người</p>
        <h1>Tiến Lên<br />Miền Nam</h1>
        <p>Rủ bạn lên bàn. Chặt heo, giữ sảnh và đánh hết bài để giành hạng nhất.</p>
        {roomEntry}
          <div className="button-row">
          <ModeLink className="button primary" id="tien-len" mode="create">Tạo phòng</ModeLink>
        </div>
      </div>
      <div className={`detail-art reveal delay-1 ${styles.heroArt}`} aria-hidden="true">
        {[0, 46, 51].map((card) => <div className={styles.heroCard} key={card}><CardFace card={card} /></div>)}
      </div>
    </section>
    <section className="game-instructions">
      <div><h2>Đánh theo vòng</h2><p>Mỗi người nhận 13 lá. Chặn bài bằng tổ hợp cùng loại và lớn hơn, hoặc dùng hàng theo luật phòng. Khi mọi đối thủ bỏ lượt, người đánh cuối mở vòng mới.</p></div>
      <div><h2>Đua đến hết ván</h2><p>Ai hết bài trước về nhất. Những người còn bài tiếp tục xác định thứ hạng. Chủ phòng có thể chỉnh tới trắng, chặt ngoài lượt và mức thưởng phạt bằng điểm ảo.</p></div>
    </section>
  </main>;
}
