import { ModeLink } from "@/components/ReleaseControls";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";

export default function LatDatDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return <main className="detail-page">
    <header className="compact-header"><Link href="/"><ArrowLeft size={20}/> Kho game</Link><span>Lật Đật</span></header>
    <section className="game-detail-hero">
      <div className="detail-copy reveal">
        <p className="kicker">Đối kháng 3D · 2–10 người online · Máy tính</p>
        <h1>Lắc lư.<br/>Vung gậy.<br/>Đừng rơi.</h1>
        <p>Rủ bạn bè đua nạp than trên tàu đang chạy hoặc đấu sinh tồn trên ba đấu trường giữa trời.</p>
        {roomEntry}
        <div className="button-row">
          <ModeLink className="button primary" id="lat-dat" mode="create">Tạo phòng <ArrowRight size={19}/></ModeLink>
          <ModeLink className="button secondary" id="lat-dat" mode="local">Chơi đơn (Hình nộm) <ArrowRight size={19}/></ModeLink>
        </div>
      </div>
      <div className="detail-art reveal delay-1"><Image src="/games/lat-dat/cover-1280.webp" alt="Chú lật đật áo hồng đứng trên đảo mây, nhìn về các tầng đảo phía trước" fill priority sizes="(max-width: 767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions">
      <h2>Cách chơi</h2>
      <h3>Chuyến Tàu Than · Đua điểm</h3>
      <p>Trong 3 phút, nhặt than lăn trên sàn hoặc lấy trực tiếp từ đống than ở toa cuối. Nhấn Space nhảy qua hai khe. Chỉ khi đứng trên toa đầu, bạn mới được 1 điểm mỗi viên ném bằng F, thả hoặc đưa thẳng vào lò. Ai nạp nhiều than nhất khi tàu về ga sẽ thắng. Bằng điểm cao nhất thì cùng đứng đầu.</p>
      <p>Ném than gây choáng 2 giây, đánh bằng xẻng gây choáng 3,5 giây. Giữ chuột nắm đối thủ rồi nhấn F để quăng. Khi tay trống, F đẩy người phía trước. Rơi khỏi tàu hoặc vào sâu trong lò thì hồi sinh sau 10 giây và giữ nguyên điểm. Số lần hạ đối thủ không tính vào điểm than.</p>
      <h3>Đấu sinh tồn</h3>
      <p>Nhặt đồ thường gần nơi xuất phát. Đồ tốt nằm trên các bệ cao và trong tủ kính dưới thấp. Nhắm vào tủ rồi nhấn F để ném đồ phá kính. Vượt vực, leo tới cờ đỏ để nhặt ngay đồ hiếm. Các kệ chỉ được bổ sung khi sang ván mới.</p>
      <p>Chủ phòng chọn 100, 200, 500 hoặc 1.000 HP cho tất cả người chơi. Hết máu hoặc rơi khỏi đảo là bị loại. Người sống cuối thắng ván. Nếu cùng bị loại, đấu lại và giữ nguyên điểm. Chủ phòng chọn từ 1 đến 10 ván cần thắng. Ai đạt mốc đó trước sẽ thắng trận.</p>
      <p>Bảng bên trái hiển thị máu, số ván thắng cạnh cúp và số lần hạ đối thủ / số lần chết. Ví dụ 2/9 nghĩa là bạn đã hạ 2 người và chết 9 lần trong trận.</p>
      <h3>Di chuyển và thoát hiểm</h3>
      <p>Dùng W A S D để di chuyển, Space để nhảy và chuột để nhìn. Giữ nút chuột tương ứng để bám bằng tay trái hoặc phải. Để leo, ngẩng lên, giữ hai nút chuột bám mép rồi giữ W và cúi nhìn xuống. Thả tay khi đã lên bờ. Nhấn E để thoát khi bị giữ.</p>
      <p>Giữ chuột trái hoặc phải để nhặt đồ bằng từng tay, rê chuột để vung và nhả để thả. Nhấn F để ném món vừa nhặt gần nhất theo hướng nhìn.</p>
      <h3>Đấu trường</h3>
      <p>Phế Tích Trên Mây có binh khí cổ, Công Trường Lơ Lửng có dụng cụ xây dựng, Quần Đảo Cầu Treo có đồ đi biển và đồ vui. Sau trận, chủ phòng có thể cho chơi lại hoặc về sảnh đổi đấu trường.</p>
      <p>Nếu khách mất mạng giữa ván, nhân vật vẫn ở trên sân và có thể bị đánh. Bấm “Kết nối lại” để tiếp tục khi phòng còn mở.</p>
      <p>Trong phòng thay đồ, bạn có thể chọn một trong 35 bộ ở các mục Anime, Hoạt hình và Phối sẵn, rồi phối riêng tóc, nón, kính, áo và quần. Chọn ô “Không mặc” ở đầu mục Kiểu áo hoặc Kiểu quần để bỏ riêng từng món. Mọi người trong phòng đều thấy lựa chọn của bạn.</p>
    </section>
  </main>;
}
