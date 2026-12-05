# Protocol

`PROTOCOL_VERSION` hiện là `1`. Message không đúng version, không có payload object hoặc type không nằm trong danh sách cho phép sẽ bị bỏ.

## Handshake

1. Guest kết nối tới `kgt-prod-<room-code>`.
2. Guest gửi `HELLO` với tên và game ID.
3. Host kiểm tra chỗ trống và trả `WELCOME` với player ID, session ID, resume token và room state.
4. Mọi message sau handshake mang session ID.

Guest đăng ký nhận message trước khi gửi `HELLO`. Lỗi PeerJS trong lúc tìm chủ phòng được chuyển sang trạng thái lỗi của transport, kể cả khi signaling đã mở thành công. Host chỉ kiểm tra phòng đầy sau khi nhận `HELLO`, khi data channel đã sẵn sàng gửi phản hồi lỗi.

Chờ signaling tối đa 15 giây; toàn bộ lần tạo/vào phòng (kể cả chờ `WELCOME`) tối đa 20 giây. Hết hạn hoặc hủy bằng nút đóng sẽ dọn listener, timer, connection và peer. Kết quả đến muộn của lần đã hủy không được đưa người chơi trở lại phòng chờ. Người chơi có thể sửa mã và bấm `Vào phòng` để thử lại.

Các giới hạn này ngăn màn hình chờ vô hạn, không thay thế TURN: nếu NAT hoặc tường lửa chặn WebRTC trực tiếp, kết nối vẫn có thể thất bại và hiển thị hướng dẫn thử lại/đổi mạng.

## Phòng

`SET_READY` là yêu cầu từ guest. Host cập nhật và phát `ROOM_STATE`. Chỉ host gửi `START`, kèm match ID và seed mê cung.

## Trận

Guest gửi `INPUT` có sequence. Host bỏ input cũ, chạy rules và gửi `STATE` khoảng 20 lần mỗi giây. Snapshot mang match ID để client bỏ dữ liệu từ trận trước.

Payload mạng luôn được xem là dữ liệu không tin cậy. TypeScript chỉ hỗ trợ lúc phát triển, không thay thế runtime validation.
