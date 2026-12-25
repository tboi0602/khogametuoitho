# Protocol

`PROTOCOL_VERSION` hiện là `2`. Message không đúng version, không có payload object hoặc type không nằm trong danh sách cho phép sẽ bị bỏ.

## Handshake

1. Guest kết nối tới `kgt-prod-mixed-<room-code>` (`kgt-prod-p2p-` ở bản toàn P2P). Tiền tố theo chế độ kết nối tách các bản dùng giao thức khác và tab cũ, tránh ghép hai máy dùng giao thức khác nhau.
2. Guest gửi `HELLO` với tên và game ID.
3. Host kiểm tra chỗ trống và trả `WELCOME` với player ID, session ID, resume token và room state.
4. Mọi message sau handshake mang session ID.

Guest đăng ký nhận message trước khi gửi `HELLO`. Lỗi PeerJS trong lúc tìm chủ phòng được chuyển sang trạng thái lỗi của transport, kể cả khi signaling đã mở thành công. Khi kênh đã mở, lỗi ghép phòng không tự ngắt trận. Nếu ICE báo `disconnected` liên tục 10 giây, ứng dụng kiểm tra lại trạng thái rồi đóng kênh bị mất để giải phóng ghế. Ping cao hoặc tab bận không kích hoạt bộ đếm này. Host chỉ kiểm tra phòng đầy sau khi nhận `HELLO`, khi data channel đã sẵn sàng gửi phản hồi lỗi.

Chờ signaling tối đa 15 giây; toàn bộ lần tạo/vào phòng (kể cả chờ `WELCOME`) tối đa 20 giây. Hết hạn hoặc hủy bằng nút đóng sẽ dọn listener, timer, connection và peer. Kết quả đến muộn của lần đã hủy không được đưa người chơi trở lại phòng chờ. Người chơi có thể sửa mã và bấm `Vào phòng` để thử lại.

Khi chạy bản tĩnh trên localhost, 127.0.0.1 hoặc [::1], nếu API trả 404 và không yêu cầu relay, cả hai phía dùng STUN để kết nối trực tiếp. Sảnh thông báo giới hạn này. Lỗi hạn mức, lỗi nhà cung cấp và website công khai vẫn yêu cầu TURN.

Trước signaling, cả host và guest lấy ICE từ `/api/ice-servers/` (chờ tối đa 8 giây ở client, 5 giây phía provider). Tổng thời gian tạo/vào phòng vẫn giới hạn 20 giây. TURN hỗ trợ relay khi mạng không cho kết nối trực tiếp; cần cấu hình credentials theo [hướng dẫn TURN](turn-setup.md).

## Phòng

Phòng không có bước sẵn sàng. Host bắt đầu được khi đủ số người đang kết nối (`canStartRoom`). Chỉ host gửi `START`, kèm match ID và seed mê cung.

## Giọng nói

`VOICE` mang `to`, `from` và một tín hiệu `state`, `offer`, `answer`, `ice` hoặc `reset`. Khách gửi cho chủ phòng; chủ phòng chỉ chuyển tới người còn trong phòng và luôn đặt lại `from` theo kênh nhận được. Tín hiệu được kiểm tra kích thước và cấu trúc ở `core/voice/voice-signal.ts`.

## Trận

Guest gửi `INPUT` có sequence. Host bỏ input cũ, chạy rules và gửi `STATE` khoảng 20 lần mỗi giây. Snapshot mang match ID để client bỏ dữ liệu từ trận trước.

Payload mạng luôn được xem là dữ liệu không tin cậy. TypeScript chỉ hỗ trợ lúc phát triển, không thay thế runtime validation.
