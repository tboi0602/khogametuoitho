# Thử nghiệm Caro và Block Duel hai người

Ngày 14/12/2026, [Worker Phase 3](https://khogametuoitho-phase3-test.vinh-vo28022005.workers.dev/) chạy phiên bản c62f3ef4-66b8-4cb5-8cb5-8a3186bd82d9. Đây là môi trường thử riêng. Danh sách chế độ cố định trong cloudflare/phase3-preview.ts, tách khỏi sổ phát hành chính. Mở Caro hai người, Block Duel hai người, Caro Local, Block Duel luyện tập và Sprint, Chaos World Solo, Tank Maze Local 2–3 người và Naruto Local. Naruto Online vẫn dùng Worker Naruto.

## Luồng trận

WebRTC qua PeerJS và TURN dùng cho sảnh và gửi thông tin bắt đầu. Sau đó mỗi máy kết nối riêng tới PairRoom qua WebSocket. Máy chủ kiểm tra hai danh sách người chơi, giữ khóa nối lại của từng ghế và không dùng tên người chơi trong URL. Việc giữ ghế thuộc phạm vi phiên trình duyệt, chưa có xác thực tài khoản. Đóng hoặc tải lại tab làm mất khóa. Trạng thái trận ở RAM, không lưu bảng xếp hạng hay khôi phục sau khi thay Worker.

- cloudflare/pair-match.ts dùng lại luật Caro và Block Duel. Caro kiểm tra lượt, vị trí và số ván. Block Duel chạy bước 1/60 giây, gửi trạng thái khoảng 20 lần/giây và cho phép dự đoán thao tác cục bộ. Server xác nhận lệnh theo số thứ tự.
- src/core/network chứa bộ đếm mất kết nối, kết nối lại, đối chiếu bàn và phần nhận trạng thái. Máy chủ dừng trận nếu socket đóng hoặc im lặng 2,2 giây. Thời gian trừ từ tín hiệu hợp lệ cuối, hạn 20 giây cộng dồn mỗi người mỗi trận. Khi đủ hai bên, tải lại trạng thái từ server. Nếu hết hạn, xử thua người vắng, hủy khi cả hai vắng hoặc không xác định được. Giữ kết quả trận đã kết thúc. Ván Caro mới hoặc loạt Block Duel mới cấp lại thời gian.
- Hai máy kiểm tra dữ liệu đã xác nhận theo cùng thứ tự ghế ở mỗi nước Caro và mỗi 10 bản cập nhật Block Duel. Khi sai, yêu cầu gửi lại, dừng nếu sai liên tục ba lần. Phép so sánh này không kiểm tra từng điểm ảnh. Độ trễ xác nhận lệnh gồm cả thời gian chờ bản cập nhật từ server.

## Kiểm tra

- `npm.cmd test -- --reporter=dot`, `npm.cmd run typecheck` và `npm.cmd run lint`. Đã qua 488 bài trong 104 tệp. Tank Maze đã thử giả lập kết quả từng vòng đến khi đủ điểm ở cả 2 và 3 ghế.
- `node scripts/check-pair-server.mjs http://127.0.0.1:8796` hoặc dùng URL Worker test. Qua sáu tình huống mất kết nối cho từng bên và cả hai trên local lẫn Cloudflare. Bao gồm thử khóa ghế sai, kiểm tra tạm dừng, nối lại, cộng dồn và hết giờ.
- `python scripts/check-pair-games.py` dùng Playwright và Edge trên Worker test. Hai ngữ cảnh trình duyệt, vào sảnh thật, lần lượt ngắt mạng từng phiên và đóng socket, xác nhận tạm dừng và chơi tiếp. Caro thắng năm quân, đổi bên đi trước và đầu hàng. Block Duel thả khối đến khi một bên hết chỗ trong ba ván, xác nhận 3–0, tái đấu, bỏ cuộc rồi cùng tái đấu lần nữa.
- `python scripts/check-local-games.py` dùng Next dev cổng 3042 hoặc GAME_HUB_URL. Qua cả sáu cấu hình trên dev và Worker test. Bài Sprint cố định seed, gửi phím theo scripts/sprint-replay.txt cho 104 khối từ bàn trống đến khi thắng và lưu thành tích. Chaos World dùng công cụ dev để kiểm tra đổi vòng, còn bản test kiểm tra tạm dừng và tiếp tục. Tank Maze trên trình duyệt kiểm tra điều khiển và tạm dừng. Chưa chơi đủ số trận thật trên hai máy.
- `python scripts/check-naruto-local.py` ghi ảnh kiểm tra riêng. Đã xác nhận Single VS People vào trận trên bản test. Tải lần đầu còn lâu. Chế độ đội mới kiểm tra đến lúc tải nhân vật.

## Dựng bản thử

Dùng `pnpm exec wrangler deploy --config wrangler.phase3.jsonc --dry-run` để kiểm tra trước. scripts/build-phase3.mjs bật NEXT_PUBLIC_PAIR_SERVER=1 và tạo thư mục riêng cho tài nguyên thử. Binding HUB gọi dịch vụ cấp TURN có giới hạn sẵn. Binding NARUTO phục vụ tài nguyên nặng từ Worker Naruto. Không bật biến NEXT_PUBLIC_PAIR_SERVER trên trang chính cho tới khi có binding PAIRS, quy tắc khóa chế độ và đường dẫn tương ứng.

Trước khi mở chính thức, áp dụng [kiểm định thực tế từng chế độ](release-modes.md). Hai trình duyệt trên một máy không thay thế hai mạng thật.
