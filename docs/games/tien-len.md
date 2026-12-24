# Tiến Lên Miền Nam

Chạy `npm run dev`, mở `/games/tien-len/` và tạo phòng. Dùng mã 4 số hoặc link mời của sảnh chung để vào cùng phòng với 2–4 người. Sảnh dùng P2P như các game khác, xem [thiết lập TURN](../turn-setup.md). Trận online chạy trên Cloudflare, riêng `npm run dev` không có Worker nên chạy trận qua P2P. Xem [kết nối trận](../architecture.md#kết-nối-trận).

Trình duyệt chủ phòng xáo bài, quản lý đồng hồ và xử lý hành động theo thứ tự. Runtime gửi riêng cho từng ghế bài trên tay của họ, số lá còn lại của đối thủ và bài công khai trên bàn. Số ván và phiên bản lượt giúp chủ phòng từ chối thao tác gửi cho bàn đã thay đổi. Chủ phòng giữ toàn bộ trạng thái nên người chơi cần tin cậy chủ phòng và giữ tab chủ phòng mở trong lúc chơi. Lịch sử điểm được lưu trong trình duyệt theo phiên phòng.

## Quy ước trong phòng

- Đôi thông không dùng lá 2. Sáu đôi bất kỳ cho phép tính tứ quý thành hai đôi.
- Khi hai người cùng đạt một loại tới trắng có cùng ưu tiên, xét theo chiều kim đồng hồ từ ghế có quyền mở ván. Nếu người thắng ván trước đã rời phòng, người giữ lá nhỏ nhất được mở ván kế tiếp.
- Điểm chặt chuyển từ người bị chặt sang người chặt khi dùng loại tổ hợp khác để chặn. Chặn cùng loại dùng so sánh thông thường. Điểm phạt thối và cóng chuyển cho người về nhất. Nếu các tổ hợp thối dùng chung lá, luật chọn tập tổ hợp không trùng lá có tổng phạt cao nhất theo cấu hình.
- Tới trắng tính điểm riêng. Mỗi đối thủ trả số điểm cấu hình cho người thắng và nhận kết quả thua tới trắng.
- Khi hết giờ ở lượt chặn, ghế đang kết nối tự bỏ lượt. Với ghế mất kết nối, bot thử chặn hợp lệ trước khi bỏ lượt. Ở lượt mở vòng, hệ thống đánh lá bắt buộc hoặc lá nhỏ nhất.
- Khi có ít nhất 2 người còn kết nối, chủ phòng có thể bấm **Ván tiếp theo** để chia bài ngay tại bàn. Ghế mất kết nối được giải phóng trước khi chia bài.
