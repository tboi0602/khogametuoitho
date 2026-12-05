# Protocol

`PROTOCOL_VERSION` hiện là `1`. Message không đúng version, không có payload object hoặc type không nằm trong danh sách cho phép sẽ bị bỏ.

## Handshake

1. Guest kết nối tới `kgt-prod-<room-code>`.
2. Guest gửi `HELLO` với tên và game ID.
3. Host kiểm tra chỗ trống và trả `WELCOME` với player ID, session ID, resume token và room state.
4. Mọi message sau handshake mang session ID.

## Phòng

`SET_READY` là yêu cầu từ guest. Host cập nhật và phát `ROOM_STATE`. Chỉ host gửi `START`, kèm match ID và seed mê cung.

## Trận

Guest gửi `INPUT` có sequence. Host bỏ input cũ, chạy rules và gửi `STATE` khoảng 20 lần mỗi giây. Snapshot mang match ID để client bỏ dữ liệu từ trận trước.

Payload mạng luôn được xem là dữ liệu không tin cậy. TypeScript chỉ hỗ trợ lúc phát triển, không thay thế runtime validation.
