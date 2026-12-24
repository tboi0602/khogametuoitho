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
        <p>Một chú lật đật mềm oặt, hai bàn tay điều khiển riêng và một chuỗi đảo mây lơ lửng. Bám mép tường, kéo thùng gỗ, đè nút mở cổng rồi đu xà qua vực để về tới cổng mây.</p>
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
      <p>Cần bàn phím và chuột. W A S D để đi, Space để nhảy, di chuột để nhìn. Giữ chuột trái hoặc phải để bám bằng tay trái hoặc phải vào gần như mọi thứ: tường, thùng, xà và cả bạn chơi cùng. Tay giơ lên theo hướng bạn nhìn: nhìn lên để với cao, đang bám thì kéo chuột xuống và bấm W để đu người lên. Rơi khỏi đảo thì quay lại lá cờ gần nhất mà cả nhóm đã tới. Trận kết thúc khi mọi người đều chui qua cổng mây.</p>
      <p>Trong sảnh chờ, bạn chọn màu da, tóc, áo, quần và kiểu tóc cho nhân vật; mọi người trong phòng đều thấy.</p>
    </section>
  </main>;
}
