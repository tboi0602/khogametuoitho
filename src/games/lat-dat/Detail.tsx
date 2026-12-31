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
        <p>Rủ bạn bè chơi trốn tìm ở trường cũ, trộm xoài ở miền Tây, đua nạp than trên tàu đang chạy hoặc đấu sinh tồn trên ba đấu trường giữa trời.</p>
        {roomEntry}
        <div className="button-row">
          <ModeLink className="button primary" id="lat-dat" mode="create">Tạo phòng <ArrowRight size={19}/></ModeLink>
          <ModeLink className="button secondary" id="lat-dat" mode="local">Chơi đơn <ArrowRight size={19}/></ModeLink>
        </div>
      </div>
      <div className="detail-art reveal delay-1"><Image src="/games/lat-dat/cover-1280.webp" alt="Chú lật đật áo hồng đứng trên đảo mây, nhìn về các tầng đảo phía trước" fill priority sizes="(max-width: 767px) 100vw, 50vw"/></div>
    </section>
    <section className="game-instructions">
      <h2>Cách chơi</h2>
      <h3>Trốn Tìm · THCS Nguyễn Thái Bình</h3>
      <p>Chơi đơn để tìm các bạn Lật Đật trong trường. Chơi theo phòng để thay nhau đi tìm. Khi người tìm đếm ngược, hãy chạy vào lớp, mở tủ gỗ rồi đóng cửa từ bên trong. Đội trốn thắng nếu còn người chưa bị bắt khi hết giờ.</p>
      <p>Dùng WASD để đi, Shift để chạy và chuột để nhìn. Nhấn E để đóng mở cửa và tủ. Khi đến gần và nhìn thấy bạn đang trốn, nhấn F để bắt.</p>
      <h3>Trộm Xoài · Vườn Xoài Miền Tây</h3>
      <p>Chọn thời gian, mục tiêu chung, số hàng xóm, số chó, kích thước vườn và cách mở chuồng trong sảnh. Chơi với bạn bè sẽ bốc thăm hai phe. Khi chơi một mình, máy làm hàng xóm.</p>
      <p>Qua mương bằng cầu, xuồng hoặc đi vòng. Vào vườn qua cổng hoặc bám rào bằng hai tay. Bấm Space để rướn, nhả rồi bấm lại hai nút chuột để bám cao hơn. Sát mép rào, giữ W và bấm Space để trèo qua. Hàng xóm chỉ được tuần tra bên trong rào.</p>
      <p>Chạm xoài để hái, mỗi tay giữ một quả. Bấm chuột trái hoặc phải để thả quả ở tay đó. Xoài rơi có thể nhặt lại. Mang quả về bến xuồng để cộng 1 điểm, xoài vàng được 3 điểm. Phe Trộm thắng ngay khi đủ điểm.</p>
      <p>Hàng xóm chạm để bắt trộm, giữ chuột phải để soi bụi, nhấn F ném dép và E đặt bẫy. Trộm giữ Z để núp bụi, F đẩy hàng xóm và E cạnh chuồng gà để cứu bạn. Hàng xóm thắng khi hết giờ hoặc khi bắt hết trộm ở luật cần bạn cứu.</p>
      <h3>Truyền Bom · Mỏ Đá Lộ Thiên</h3>
      <p>Người giữ bom chạy nhanh hơn 30% theo mặc định. Chạm người khác để truyền bom, rồi tận dụng 0,8 giây miễn nhận lại để chạy qua cầu gỗ hoặc nhảy lên bệ phóng. Mỗi đợt nổ làm sân thu hẹp. Ai nhiều điểm nhất sau số ván đã chọn sẽ thắng.</p>
      <p>Giữ chuột trái hoặc phải để nhặt đá, than, gạch và thùng gỗ nhỏ. Nhắm rồi nhấn F để ném gây choáng. Đồ rơi ai cũng nhặt lại được. Bom chỉ truyền khi chạm người.</p>
      <p>Trong sảnh, chọn mức có sẵn hoặc chọn Khác và nhập số. Chủ phòng có thể chỉnh thời gian, số bom, số ván, thời gian choáng và mức tăng tốc. Mỗi người chỉ giữ một bom và luôn có người để truyền.</p>
      <h3>Chuyến Tàu Than · Đua điểm</h3>
      <p>Chọn thời gian đua và hồi sinh ở sảnh. Nhặt than lăn trên sàn hoặc lấy trực tiếp từ đống than ở toa cuối. Nhấn Space nhảy qua hai khe. Chỉ khi đứng trên toa đầu, bạn mới được 1 điểm mỗi viên ném bằng F, thả hoặc đưa thẳng vào lò. Ai nạp nhiều than nhất khi tàu về ga sẽ thắng. Bằng điểm cao nhất thì cùng đứng đầu.</p>
      <p>Ném than gây choáng 2 giây, đánh bằng xẻng gây choáng 3,5 giây. Giữ chuột nắm đối thủ rồi nhấn F để quăng. Khi tay trống, F đẩy người phía trước. Rơi khỏi tàu hoặc vào sâu trong lò thì hồi sinh theo thời gian đã chọn và giữ nguyên điểm. Số lần hạ đối thủ không tính vào điểm than.</p>
      <p>Trong lúc chờ hồi sinh, dùng WASD để bay quanh tàu, rê chuột để nhìn, Space để lên cao, Z để hạ xuống và giữ Shift để bay nhanh. Camera tự trở về nhân vật khi bạn hồi sinh.</p>
      <h3>Đấu sinh tồn</h3>
      <p>Nhặt đồ thường gần nơi xuất phát. Đồ tốt nằm trên các bệ cao và trong tủ kính dưới thấp. Nhắm vào tủ rồi nhấn F để ném đồ phá kính. Vượt vực, leo tới cờ đỏ để nhặt ngay đồ hiếm. Các kệ chỉ được bổ sung khi sang ván mới.</p>
      <p>Chủ phòng chọn hoặc nhập số HP cho tất cả người chơi. Hết máu hoặc rơi khỏi đảo là bị loại. Người sống cuối thắng ván. Nếu cùng bị loại, đấu lại và giữ nguyên điểm. Chủ phòng đặt số ván cần thắng. Ai đạt mốc đó trước sẽ thắng trận.</p>
      <p>Bảng bên trái hiển thị máu, số ván thắng cạnh cúp và số lần hạ đối thủ / số lần chết. Ví dụ 2/9 nghĩa là bạn đã hạ 2 người và chết 9 lần trong trận.</p>
      <h3>Di chuyển và thoát hiểm</h3>
      <p>Dùng W A S D để di chuyển, Space để nhảy và chuột để nhìn. Khi bị nắm bằng tay, nhấn E liên tục 20 lần để thoát. Ngừng 0,7 giây thì vòng tiến trình trở về 0.</p>
      <p>Giữ chuột trái hoặc phải để bám tường bằng từng tay. Bấm Space để rướn, nhả chuột lúc vai nhô lên rồi bấm lại ngay để bám cao hơn. Hai tay rướn mạnh hơn một tay. Khi đến sát mép, giữ nguyên chuột, giữ W và bấm Space để trèo lên.</p>
      <p>Giữ chuột trái hoặc phải để nhặt đồ bằng từng tay, rê chuột để vung và nhả để thả. Nhấn F để ném món vừa nhặt gần nhất theo hướng nhìn.</p>
      <h3>Đấu trường</h3>
      <p>Phế Tích Trên Mây có binh khí cổ, Công Trường Lơ Lửng có dụng cụ xây dựng, Quần Đảo Cầu Treo có đồ đi biển và đồ vui. Sau trận, chủ phòng có thể cho chơi lại hoặc về sảnh đổi đấu trường.</p>
      <p>Nếu khách mất mạng giữa ván, nhân vật vẫn ở trên sân và có thể bị đánh. Bấm “Kết nối lại” để tiếp tục khi phòng còn mở.</p>
      <p>Trong phòng thay đồ, bạn có thể chọn dáng Nam/Nữ và một trong 67 bộ, từ nhóm Dễ thương, áo bà ba, áo dài, đồng phục tài xế, trang phục cổ tích đến các bộ anime và hoạt hình, rồi phối riêng tóc, nón, kính, áo và quần. Chọn ô “Không mặc” ở đầu mục Kiểu áo hoặc Kiểu quần để bỏ riêng từng món. Mọi người trong phòng đều thấy lựa chọn của bạn.</p>
    </section>
  </main>;
}
