import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FilmStrip } from "@phosphor-icons/react/dist/ssr";
import { STUDIO_PATH } from "./paths";

export default function LongTiengDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20} /> Kho game</Link><span>Lồng Tiếng</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal">
        <p className="kicker">Lồng tiếng · 2–8 người online · Cần micro</p>
        <h1>Một clip.<br />Cả hội bạn.<br />Ai nói gì?</h1>
        <p>Tải lên một đoạn video dưới 5 phút. Máy tự cắt lời thoại, làm vietsub và chia vai ngẫu nhiên. Mỗi người thu giọng phần mình, xong cả nhóm xem bản ghép và tải về.</p>
        {roomEntry}
        <div className="button-row">
          <ModeLink className="button primary" id="long-tieng" mode="create">Tạo phòng <ArrowRight size={19} /></ModeLink>
          <Link className="button secondary" href={STUDIO_PATH} prefetch={false}><FilmStrip size={19} /> Tạo video trước</Link>
        </div>
      </div>
      <div className="detail-art reveal delay-1"><Image src="/games/long-tieng/cover-1280.webp" alt="Cuộn phim có phụ đề, một chiếc micro và bong bóng thoại" fill priority sizes="(max-width: 767px) 100vw, 50vw" /></div>
    </section>
    <section className="game-instructions">
      <h2>Cách chơi</h2>
      <h3>1. Chủ phòng chuẩn bị clip</h3>
      <p>Muốn chuẩn bị trước? Bấm “Tạo video trước” để tải clip, sửa lời và vai rồi lưu vào tài khoản (giữ cho tới khi bạn xoá). Lúc mở phòng, chủ phòng chọn lại clip đó.</p>
      <p>Chọn video dưới 5 phút từ máy, hoặc cắt và căn khung một video dài hơn trong “Tạo video trước”. Video MP4 hoặc WebM tới 1080p và dưới 95 MB được tải lên luôn. Video lớn hơn 1080p, nặng hơn 95 MB hoặc định dạng khác (như .mov của iPhone) được thu nhỏ về 720p ngay trên máy bạn rồi mới tải lên. Máy nghe lời thoại, cắt thành từng câu và dịch vietsub khi clip không phải tiếng Việt.</p>
      <p>Máy chưa biết ai nói câu nào, nên chủ phòng đặt vai cho từng câu. Chủ phòng cũng sửa được giờ bắt đầu, giờ kết thúc, lời gốc và vietsub, thêm hoặc xoá câu khi máy nghe chưa đúng.</p>
      <p>Muốn có nhạc nền, chủ phòng tách nhạc khỏi giọng ở trang tách giọng rồi tải file MP3 lên. Đoạn không ai thu vẫn giữ tiếng gốc; trong đoạn có giọng thu, tiếng gốc tắt và nhạc nền (nếu có) phát dưới giọng. Bấm “Lưu gói về máy” để giữ clip, nhạc và lời trong một file, lần sau chọn file đó là dùng lại được.</p>
      <h3>2. Máy chia vai ngẫu nhiên</h3>
      <p>Không ai được chọn vai, và vai nào có lời cũng phải có người nhận. Nhiều vai hơn người thì có người lồng hai vai. Ít vai hơn người thì câu của một vai được chia lần lượt cho vài người.</p>
      <h3>3. Thu giọng</h3>
      <p>Bấm Xem để nghe câu gốc, xem bao nhiêu lần cũng được. Bấm thu thì video tắt hẳn tiếng, đếm ngược 2 giây rồi micro thu. Nghe thử, thu lại bao nhiêu lần cũng được, ưng thì gửi.</p>
      <h3>4. Xem thành phẩm</h3>
      <p>Khi mọi câu đã có giọng, chủ phòng ghép video. Cả nhóm xem lại cùng nhau và ai cũng tải được video về máy, có hoặc không kèm vietsub. Video trên máy chủ tự xoá sau 24 giờ.</p>
    </section>
  </main>;
}
