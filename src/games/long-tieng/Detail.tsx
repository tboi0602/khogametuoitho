import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

export default function LongTiengDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20} /> Kho game</Link><span>Lồng Tiếng</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal">
        <p className="kicker">Lồng tiếng · 2–8 người online · Cần micro</p>
        <h1>Một clip.<br />Cả hội bạn.<br />Ai nói gì?</h1>
        <p>Tải lên một đoạn video dưới 2 phút. Máy tự cắt lời thoại, làm vietsub và chia vai ngẫu nhiên. Mỗi người thu giọng phần mình, xong cả nhóm xem bản ghép và tải về.</p>
        {roomEntry}
        <div className="button-row">
          <ModeLink className="button primary" id="long-tieng" mode="create">Tạo phòng <ArrowRight size={19} /></ModeLink>
        </div>
      </div>
      <div className="detail-art reveal delay-1"><Image src="/games/long-tieng/cover-1280.webp" alt="Cuộn phim có phụ đề, một chiếc micro và bong bóng thoại" fill priority sizes="(max-width: 767px) 100vw, 50vw" /></div>
    </section>
    <section className="game-instructions">
      <h2>Cách chơi</h2>
      <h3>1. Chủ phòng chuẩn bị clip</h3>
      <p>Chọn video dưới 2 phút từ máy. Video lớn hơn 720p được thu nhỏ ngay trên máy bạn rồi mới tải lên. Máy nghe lời thoại, cắt thành từng câu và dịch vietsub khi clip không phải tiếng Việt.</p>
      <p>Máy chưa biết ai nói câu nào, nên chủ phòng đặt vai cho từng câu. Chủ phòng cũng sửa được giờ bắt đầu, giờ kết thúc, lời gốc và vietsub, thêm hoặc xoá câu khi máy nghe chưa đúng.</p>
      <h3>2. Máy chia vai ngẫu nhiên</h3>
      <p>Không ai được chọn vai, và vai nào có lời cũng phải có người nhận. Nhiều vai hơn người thì có người lồng hai vai. Ít vai hơn người thì câu của một vai được chia lần lượt cho vài người.</p>
      <h3>3. Thu giọng</h3>
      <p>Bấm thu, video chạy trước 2 giây có tiếng gốc để bạn bắt nhịp. Đến câu của bạn thì tiếng gốc tắt và micro bắt đầu thu. Nghe thử, thu lại bao nhiêu lần cũng được, ưng thì gửi.</p>
      <h3>4. Xem thành phẩm</h3>
      <p>Khi mọi câu đã có giọng, chủ phòng ghép video. Cả nhóm xem lại cùng nhau và ai cũng tải được video về máy, có hoặc không kèm vietsub. Video trên máy chủ tự xoá sau 24 giờ.</p>
    </section>
  </main>;
}
