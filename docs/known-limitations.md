# Giới hạn đã biết

- Đã chuyển tích hợp sang Cloudflare TURN; cần Worker secrets và kiểm chứng relay thực tế sau khi kích hoạt tài khoản. Test Metered trước đây không chứng minh Cloudflare TURN hoạt động. TURN không thay thế signaling hoặc bảo đảm vượt mọi tường lửa.
- Không có backend authoritative, phù hợp nhóm tin cậy nhỏ.
- Host mất state thì phiên kết thúc.
- Resume token đã có trong handshake nhưng chưa có state machine reconnect đủ 30 giây.
- Chưa pause/resync đầy đủ khi tab host hoặc guest bị ẩn.
- Chưa có backpressure dựa trên `RTCDataChannel.bufferedAmount`.
- Chưa có prediction/reconciliation cho xe guest.
- Chưa chạy ma trận mạng production hoặc benchmark chính thức.
- Mobile chỉ hỗ trợ giao diện ngoài trận, chưa có touch controls.
