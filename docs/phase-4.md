# Phase 4 · Phòng online 2–4 người

Ngày 14/12/2026. Bản cục bộ dùng cấu hình riêng `wrangler.phase4.jsonc`. Chỉ bật chế độ nhóm khi cả trình duyệt và Worker cùng dùng cấu hình này. Trang chính và Worker Naruto giữ cấu hình phát hành riêng.

| Game | Số ghế thử | Khi có người mất mạng trong phòng từ ba ghế |
| --- | --- | --- |
| Tiến Lên | 2–4 | Chờ khi đến lượt người vắng. Sau 20 giây, xếp cuối, giữ bài để tính điểm, tiếp tục ván. |
| Tank Maze, Chaos World | 2–4 | Xóa thao tác đang giữ, trận tiếp tục. Hết 20 giây thì loại ghế. |
| Block Duel | 2–4 | Bàn vẫn chạy theo luật, hết 20 giây thì loại ghế. |
| Caro | 2 | Giữ luật hai người của [Phase 3](phase-3.md). |

Phòng hai người dùng chung ngân sách 20 giây cộng dồn cho từng người mỗi trận, tính từ tín hiệu hợp lệ cuối. Trận tạm dừng khi phát hiện mất kết nối. Hết hạn xử thua người vắng, hủy nếu không đủ căn cứ xác định. Với phòng từ ba người, mỗi lần nối lại thành công cấp lại 20 giây cho lần gián đoạn tiếp theo.

## Thành phần

- Sảnh WebRTC chuyển danh sách người chơi sang `cloudflare/pair-room.ts`. Mỗi trình duyệt giữ khóa riêng trong bộ nhớ và kết nối WebSocket trực tiếp với máy chủ trận. Không thể nhận lại ghế bằng cách tải lại trang.
- `cloudflare/group-match.ts` chạy luật có sẵn, chia bài riêng từng ghế và cập nhật các game thời gian thực với bước 1/60 giây. Block Duel dùng `cloudflare/pair-match.ts`. `cloudflare/group-budget.ts` theo dõi từng ghế trong phòng từ ba người.
- Chỉ trận hiện tại chạy độc lập với chủ phòng. Tạo phòng, vào trận và mở ván mới của Tiến Lên hoặc Chaos World vẫn cần sảnh. Tank Maze dùng danh sách cố định, chưa nhận thêm người giữa trận. Chưa khôi phục sau khi Worker khởi động lại.

## Chạy thử

Chạy `pnpm exec wrangler dev --config wrangler.phase4.jsonc --local --ip 127.0.0.1 --port 8796` rồi dùng cửa sổ khác chạy từng lệnh sau.

```powershell
node scripts/check-pair-server.mjs
node scripts/check-group-server.mjs
$env:SEATS="2"
$env:GAMES="tank-maze tien-len chaos-world"
python scripts/check-group-games.py
$env:SEATS="3"
$env:GAMES="tien-len tank-maze chaos-world block-duel"
python scripts/check-group-games.py
$env:SEATS="4"
python scripts/check-group-games.py
```

Edge và Playwright dùng cấu hình ICE giả lập ở localhost vì không có binding HUB từ xa. Dữ liệu trận đi qua Worker cục bộ. Trước khi mở từng chế độ, kiểm tra TURN, điều khiển đồng thời, kết quả, tái đấu và mất mạng trên các máy khác mạng theo [tiêu chí phát hành](release-modes.md).

## Kết quả cục bộ ngày 14/12/2026

- Build, TypeScript, ESLint và 509 bài kiểm thử trong 110 tệp đều qua.
- Sáu kịch bản hồi quy WebSocket của Caro và Block Duel hai người đều qua. Mười hai tổ hợp gồm bốn game và ba quy mô phòng đều qua bài kiểm tra kết nối. Phòng bốn người có thử mất chủ phòng hơn 20 giây và từ chối ghế đã bị loại. Tank Maze và Chaos World có kiểm tra thay đổi góc hoặc vị trí của từng ghế trên các máy.
- Edge qua ba lượt thử ngắt và nối lại lần lượt hai phía của Tiến Lên, Tank Maze, Chaos World. Cả bốn game nhóm qua tám lượt thử đóng tab chủ phòng ở quy mô ba và bốn người. Hai bài thử sau khi đóng tab và chờ hết 20 giây chạy riêng trên trình duyệt và WebSocket.
- Chưa xác nhận chất lượng đường truyền thực tế, mức tiêu thụ băng thông, độ ổn định trận dài hay hoàn thành tất cả các ván nhiều người. Chưa triển khai lên Cloudflare.
