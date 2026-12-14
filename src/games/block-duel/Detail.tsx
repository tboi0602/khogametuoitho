import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

export default function BlockDuelDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20}/> Kho game</Link><span>Block Duel</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal"><p className="kicker">Xếp khối · Solo & phòng 10 người</p><h1>Từng khối.<br/>Đúng chỗ.</h1><p>Luyện tập, chinh phục Sprint 40 hàng hoặc rủ bạn bè vào phòng. Xóa hàng để gửi rác sang đối thủ và chạm 3 ván thắng.</p>{roomEntry}
          <div className="button-row"><ModeLink className="button primary" id="block-duel" mode="create">Tạo phòng <ArrowRight size={19}/></ModeLink><ModeLink className="button secondary" id="block-duel" mode="local">Chơi đơn</ModeLink>
          <Link className="button secondary" href="/ai-lab/">AI Lab · Tạo dữ liệu &amp; train</Link></div></div>
      <div className="detail-art reveal delay-1"><Image src="/games/block-duel/cover-1280.webp" alt="Khối chữ T vàng rơi vào khoảng trống giữa các hàng gạch" fill priority sizes="(max-width: 767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions"><h2>Cách chơi</h2><p>Ghép kín một hàng để xóa hàng đó. Dùng phím mũi tên để di chuyển, Z/X để xoay, Space để chốt khối và C để giữ khối.</p><p>Online hỗ trợ phòng tối đa 10 người; người sống cuối cùng thắng ván.</p></section>
  </main>;
}
