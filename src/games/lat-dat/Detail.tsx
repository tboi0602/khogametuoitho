import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

export default function LatDatDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20}/> Kho game</Link><span>Lật Đật</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal">
        <p className="kicker">Giải đố vật lý 3D · Solo hoặc 2–4 người · Máy tính</p>
        <h1>Lắc lư.<br/>Bám chặt.<br/>Đừng rơi.</h1>
        <p>Bám diều lượn qua Đảo Mây, né búa quét rồi rủ bạn mở cổng gió. Muốn tập đẩy thùng, hãy ghé Bến Gỗ. Trạm Kéo Mây và Đèo Băng cần ít nhất hai người.</p>
        {roomEntry}
        <div className="button-row">
          <ModeLink className="button primary" id="lat-dat" mode="create">Tạo phòng <ArrowRight size={19}/></ModeLink>
          <ModeLink className="button secondary" id="lat-dat" mode="local">Chơi một mình</ModeLink>
        </div>
      </div>
      <div className="detail-art reveal delay-1"><Image src="/games/lat-dat/cover-1280.webp" alt="Chú lật đật áo hồng đứng trên đảo mây, nhìn về các tầng đảo phía trước" fill priority sizes="(max-width: 767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions">
      <h2>Cách chơi</h2>
      <p>Cần bàn phím và chuột. W A S D để đi, Space để nhảy, di chuột để nhìn. Giữ chuột trái hoặc phải để bám bằng tay trái hoặc phải vào gần như mọi thứ: tường, thùng, xà và cả bạn chơi cùng. Tay giơ lên theo hướng bạn nhìn: nhìn lên để với cao, đang bám thì kéo chuột xuống và bấm W để đu người lên. Đảo Mây có cờ hồi sinh riêng cho từng người. Ba màn còn lại dùng chung cờ. Trận kết thúc khi mọi người đều chui qua cổng mây.</p>
      <p>Ở Đảo Mây, giữ hai nút cùng lúc để mở cổng. Một người có thể kê bao cát hoặc đi đảo tím để giữ nút xanh và hãm búa cho cả đội. Nhấn E để thoát khi bị giữ.</p>
      <p>Nếu rớt mạng, bấm “Kết nối lại”. Khi mất chủ phòng ở Đảo Mây, một khách có thể tạo phòng mới trong cùng thẻ trình duyệt và chọn “Tiếp tục lượt bị ngắt”.</p>
      <p>Trong sảnh chờ, bạn chọn màu da, tóc, áo, quần và kiểu tóc cho nhân vật. Mọi người trong phòng đều thấy.</p>
    </section>
  </main>;
}
