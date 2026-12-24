# Thử nghiệm Caro hai người

Bản thử dùng `wrangler.phase3.jsonc`.

## Luồng trận

WebRTC qua PeerJS và TURN dùng cho sảnh và gửi thông tin bắt đầu. Sau đó mỗi máy kết nối riêng tới PairRoom qua WebSocket. Máy chủ kiểm tra hai danh sách người chơi, giữ khóa nối lại của từng ghế và không dùng tên người chơi trong URL. Việc giữ ghế thuộc phạm vi phiên trình duyệt, chưa có xác thực tài khoản. Đóng hoặc tải lại tab làm mất khóa. Trạng thái trận ở RAM, không lưu bảng xếp hạng hay khôi phục sau khi thay Worker.

- `cloudflare/pair-match.ts` dùng luật Caro để kiểm tra từng nước đi.
- Hai máy đối chiếu bàn cờ sau mỗi nước đi và yêu cầu gửi lại trạng thái nếu có sai lệch.

## Kiểm tra

- `npm test`, `npm run typecheck` và `npm run lint`.
- `node scripts/check-pair-server.mjs http://127.0.0.1:8796` kiểm tra mất kết nối.
- `python scripts/check-pair-games.py` kiểm tra Caro qua hai phiên Edge.
- `python scripts/check-local-games.py` kiểm tra Caro và Bắn xe tăng trên máy.
- `python scripts/check-naruto-local.py` ghi ảnh kiểm tra riêng. Đã xác nhận Single VS People vào trận trên bản test. Tải lần đầu còn lâu. Chế độ đội mới kiểm tra đến lúc tải nhân vật.

## Dựng bản thử

Dùng `pnpm exec wrangler deploy --config wrangler.phase3.jsonc --dry-run` để kiểm tra trước. scripts/build-phase3.mjs bật NEXT_PUBLIC_MATCH_TRANSPORT=preview-pair và tạo thư mục riêng cho tài nguyên thử. Binding HUB gọi dịch vụ cấp TURN có giới hạn sẵn. Binding NARUTO phục vụ tài nguyên nặng từ Worker Naruto. Không bật biến NEXT_PUBLIC_PAIR_SERVER trên trang chính cho tới khi có binding PAIRS, quy tắc khóa chế độ và đường dẫn tương ứng.

Trước khi mở chính thức, áp dụng [kiểm định thực tế từng chế độ](release-modes.md). Hai trình duyệt trên một máy không thay thế hai mạng thật.
