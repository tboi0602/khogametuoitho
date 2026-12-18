# Bắn xe tăng

## Cải thiện trải nghiệm và vào vòng

- Mảnh bom không chiếm giới hạn đạn bắn của xe. Chuột và bàn phím cùng chịu giới hạn tốc độ xoay; góc ngắm không hợp lệ bị từ chối.
- Khách online nội suy vị trí giữa các snapshot, gửi ngay nhấn/nhả phím và bắn; heartbeat vẫn duy trì 20 Hz. Dịch chuyển, xe bị hạ và đổi vòng không được nội suy xuyên cảnh.
- Cuối vòng hiển thị người nhận thêm một điểm hoặc hòa, kèm người gây sát thương và loại vũ khí, phân biệt tự trúng đạn và mảnh mìn.
- Người vào phòng Bắn xe tăng đang chơi nằm trong hàng đợi. Người đã sẵn sàng và còn kết nối được vào ghế trống ở đầu vòng tiếp theo theo thứ tự chờ, giữ nguyên trận và điểm cũ. Khi thiếu hai người, phòng chờ bổ sung thay vì tự cộng điểm cho người còn lại.

## Luật

- Local 2–3 người; online 2–10 người (host nhận input của mọi khách, phát snapshot cho tất cả). Chơi vô hạn, chỉ cộng tỉ số.
- Xe tiến/lùi theo hướng nòng và xoay trái/phải.
- Đạn thường: tối đa 5 viên sống, cooldown 0,34 giây, tốc độ 155 đơn vị/giây.
- Đạn sống 7 giây và phản xạ trên tường.
- Đạn có thể hạ chính chủ sau khi rời nòng.
- Người sống cuối nhận 1 điểm. Cùng bị hạ trong một tick là hòa.
- Không giới hạn thời gian. Nghỉ 1,2 giây trước vòng tiếp theo.
- Map đổi kích thước và bố cục, mọi phòng có đường thông; xe xuất hiện ở các phòng khác nhau.
- Thân và cả nòng xe đều kiểm tra va chạm. Đạn không được sinh phía bên kia vách nằm giữa thân và miệng nòng.

## Điều khiển

- Ba kiểu: WASD + Space; mũi tên + Enter (hoặc M); chuột (xe chạy theo con trỏ, click để bắn).
- Online: mỗi người tự chọn trước khi tạo/vào phòng. Local: mỗi người một kiểu, chọn trùng sẽ hoán đổi.
- Trong trận, mở **Cài đặt → Tùy chỉnh phím điều khiển** để đổi các phím tiến, lùi, xoay, bắn và kỹ năng. Phím được lưu theo trình duyệt và có thể khôi phục về mặc định.

Input chỉ được chặn khi canvas đang focus. Mất focus sẽ nhả toàn bộ phím.
Local tự tạm dừng khi mất focus; Esc để tạm dừng. Nhạc và âm thanh có nút bật/tắt riêng.

## Vũ khí

Lái qua ô vật phẩm để nhặt; phím bắn hiện tại dùng cho mọi vũ khí. Khi đang giữ bom chờ nổ hoặc đang nạp thì không thay vũ khí bởi vật phẩm khác.

| Loại        | Cơ chế                                                                                                                                                                                                                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Laser       | Tia tức thời theo đường ngắm nét đứt, nảy tường, tầm 700, có thể trúng chủ; 2 phát                                                                                                                                                                                                                                   |
| Shotgun     | 20 viên tỏa rộng, sống 2,5 giây; 3 phát                                                                                                                                                                                                                                                                              |
| Liên thanh  | Nhấn cò bắn ngay nếu có thể, tối đa 24 viên trong 2,5 giây từ lúc nhấn. Nhả cò hoặc hết thời gian sẽ bỏ đạn còn lại, kể cả khi chưa bắn được viên nào                                                                                                                                                                |
| Tự tìm      | Bay 1,5 giây rồi tìm xe gần nhất, kể cả xe đã bắn; bẻ lái 2,8 rad/s; 2 quả                                                                                                                                                                                                                                           |
| Bom mảnh    | Bấm bắn, nhả rồi bấm lại để nổ; chạm xe hoặc sau 4 giây cũng nổ thành 24 mảnh với góc và tốc độ khác nhau. Mảnh khựng 80–160 ms khi chạm mỗi tường rồi xuyên qua, giữ tốc độ tối thiểu 140 px/s và bay tới mép map thay vì hết hạn sau 2,5 giây. Vụ nổ rung nhẹ sân đấu 0,28 giây, tôn trọng chế độ giảm chuyển động |
| Mìn         | Đặt sau xe, ẩn sau 0,8 giây; giẫm lên hiện lại, di chuyển tiếp sẽ nổ; 3 quả                                                                                                                                                                                                                                          |
| Xuyên tường | Nạp 2 giây, khóa xe trong lúc nạp, bắn tia xuyên vách trong map và dừng ở biên ngoài; 1 phát                                                                                                                                                                                                                         |

Các thông số gameplay là mô phỏng, không phải xác nhận mọi giá trị trùng bản Flash. Video tham chiếu: https://youtu.be/2OEHqoIHBco. Hiệu ứng âm thanh lấy từ DefineSound của file AZ v2.1 do trang Y8 nhúng; nguồn và cách trích nằm tại `public/games/tank-maze/audio/SOURCE.txt`. Nhạc nền và tiếng xe chạy vẫn do engine tổng hợp.

## Kiểm tra local 2026-12-06

Đã chơi đủ các loại trên sân thử tạm dùng cùng rules, renderer, controls và audio. Xác nhận P2 di chuyển khi bắn tên lửa tự tìm; kiểm tra quay nòng, shotgun, bom nổ/mảnh văng, mìn khi lùi giẫm lên, laser và tia xuyên vách. Sân thử không thuộc production. Có regression test cho nòng xuyên vách mỏng, va chạm cả nòng, P2 di chuyển, các cơ chế đặc biệt và phát âm không lặp theo snapshot. Toàn bộ 24 tệp âm thanh nguồn được kiểm tra giải mã bằng FFmpeg.

## Kỹ thuật

World dùng đơn vị độc lập CSS. Renderer scale world theo canvas và giới hạn DPR ở 2. Simulation chạy fixed-step 1/60 giây, giới hạn elapsed mỗi frame để không chạy bù quá lớn sau khi tab ngủ.
