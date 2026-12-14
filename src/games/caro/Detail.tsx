import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

export default function CaroDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20}/> Kho game</Link><span>Caro</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal"><p className="kicker">Theo lượt · Bàn cờ vô hạn</p><h1>Năm quân.<br/>Một nước cờ.</h1><p>Bàn cờ vô hạn cho hai người. Lần lượt đặt X và O để tạo hàng năm quân còn trống ít nhất một đầu.</p>{roomEntry}
          <div className="button-row"><ModeLink className="button primary" id="caro" mode="create">Tạo phòng <ArrowRight size={19}/></ModeLink><ModeLink className="button secondary" id="caro" mode="local">Chơi local</ModeLink></div></div>
      <div className="detail-art reveal delay-1"><Image src="/games/caro/cover-1280.webp" alt="Năm quân X đỏ nối thành đường chéo trên bàn cờ" fill priority sizes="(max-width: 767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions"><h2>Cách chơi</h2><p>Mỗi lượt đặt một quân vào ô trống. Bạn thắng khi có ít nhất năm quân liên tiếp theo hàng ngang, dọc hoặc chéo và còn trống ít nhất một đầu. Nếu đối thủ chặn cả hai đầu, ván cờ tiếp tục. Hai người luân phiên đi trước sau mỗi ván và giữ nguyên quân X, O. Nếu một người đầu hàng, đối thủ được cộng một điểm. Giữ Space rồi kéo để di chuyển bàn cờ vô hạn.</p></section>
  </main>;
}
